import Capacitor
import Foundation

/// Minik Ada yerel dosya katmanı (docs/39 §3.4). Stok Filesystem eklentisinin vermediği
/// fsync, atomik yeniden adlandırma ve boş alan sorgusunu sağlar.
/// Kök: Library/Application Support/minik/. `cache/`, `diag/`, `device/`, `corrupt/`, `safety/`
/// iCloud yedeğinden hariç tutulur (docs/39 §3.12).
@objc(MinikStoragePlugin)
public class MinikStoragePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "MinikStoragePlugin"
    public let jsName = "MinikStorage"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "write", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "append", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "read", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "rename", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "remove", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "list", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stat", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "syncDir", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "freeSpace", returnType: CAPPluginReturnPromise),
    ]

    /// docs/41 §3.8 iOS listesi; kayıt (slot0/ geri kalanı, meta.json) yedeğe girer.
    private static let excludedFromBackup: Set<String> = ["cache", "diag", "device", "tmp", "media/album", "slot0/corrupt", "slot0/safety"]

    /// Öz nitelik dizin yeniden oluşturulunca kaybolur; her açılışta var olan dizinler için yeniden yazılır.
    override public func load() {
        for rel in MinikStoragePlugin.excludedFromBackup {
            let dir = root.appendingPathComponent(rel, isDirectory: true)
            if FileManager.default.fileExists(atPath: dir.path) { markBackupExclusion(dir) }
        }
    }

    private lazy var root: URL = {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        let r = base.appendingPathComponent("minik", isDirectory: true)
        try? FileManager.default.createDirectory(at: r, withIntermediateDirectories: true)
        return r
    }()

    private enum StorageFailure: Error { case invalidPath, notFound, io(String) }

    private func resolve(_ rel: String?) throws -> URL {
        guard let rel = rel, !rel.hasPrefix("/"), !rel.contains(".."), !rel.contains("\\") else { throw StorageFailure.invalidPath }
        return rel.isEmpty ? root : root.appendingPathComponent(rel)
    }

    private func ensureParent(_ url: URL) throws {
        let parent = url.deletingLastPathComponent()
        if !FileManager.default.fileExists(atPath: parent.path) {
            try FileManager.default.createDirectory(at: parent, withIntermediateDirectories: true)
            markBackupExclusion(parent)
        }
    }

    private func markBackupExclusion(_ dir: URL) {
        let rel = dir.path.replacingOccurrences(of: root.path + "/", with: "")
        guard MinikStoragePlugin.excludedFromBackup.contains(rel) else { return }
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        var d = dir
        try? d.setResourceValues(values)
    }

    private func fail(_ call: CAPPluginCall, _ error: Error) {
        switch error {
        case StorageFailure.notFound: call.reject("not found", "NOT_FOUND")
        case StorageFailure.invalidPath: call.reject("invalid path", "IO")
        default:
            let ns = error as NSError
            let noSpace = ns.domain == NSCocoaErrorDomain && ns.code == NSFileWriteOutOfSpaceError
            call.reject(ns.localizedDescription, noSpace ? "NO_SPACE" : "IO")
        }
    }

    private func writeData(_ url: URL, _ data: Data, append: Bool, sync: Bool) throws {
        try ensureParent(url)
        if !append || !FileManager.default.fileExists(atPath: url.path) {
            if !FileManager.default.createFile(atPath: url.path, contents: nil) { throw StorageFailure.io("create") }
        }
        let handle = try FileHandle(forWritingTo: url)
        defer { try? handle.close() }
        if append { try handle.seekToEnd() }
        try handle.write(contentsOf: data)
        if sync { try handle.synchronize() }
    }

    @objc func write(_ call: CAPPluginCall) {
        do {
            guard let data = Data(base64Encoded: call.getString("data") ?? "") else { throw StorageFailure.io("base64") }
            try writeData(try resolve(call.getString("path")), data, append: false, sync: call.getBool("sync") ?? false)
            call.resolve()
        } catch { fail(call, error) }
    }

    @objc func append(_ call: CAPPluginCall) {
        do {
            guard let data = Data(base64Encoded: call.getString("data") ?? "") else { throw StorageFailure.io("base64") }
            try writeData(try resolve(call.getString("path")), data, append: true, sync: call.getBool("sync") ?? false)
            call.resolve()
        } catch { fail(call, error) }
    }

    @objc func read(_ call: CAPPluginCall) {
        do {
            let url = try resolve(call.getString("path"))
            guard FileManager.default.fileExists(atPath: url.path) else { throw StorageFailure.notFound }
            let data = try Data(contentsOf: url)
            call.resolve(["data": data.base64EncodedString()])
        } catch { fail(call, error) }
    }

    @objc func rename(_ call: CAPPluginCall) {
        do {
            let from = try resolve(call.getString("from"))
            let to = try resolve(call.getString("to"))
            guard FileManager.default.fileExists(atPath: from.path) else { throw StorageFailure.notFound }
            // rename(2): aynı birimde atomik, hedef varsa değiştirir.
            if Darwin.rename(from.path, to.path) != 0 { throw StorageFailure.io(String(cString: strerror(errno))) }
            call.resolve()
        } catch { fail(call, error) }
    }

    @objc func remove(_ call: CAPPluginCall) {
        do {
            let url = try resolve(call.getString("path"))
            if FileManager.default.fileExists(atPath: url.path) { try FileManager.default.removeItem(at: url) }
            call.resolve()
        } catch { fail(call, error) }
    }

    @objc func list(_ call: CAPPluginCall) {
        do {
            let dir = try resolve(call.getString("dir") ?? "")
            var names: [String] = []
            if let entries = try? FileManager.default.contentsOfDirectory(atPath: dir.path) {
                for n in entries.sorted() {
                    var isDir: ObjCBool = false
                    if FileManager.default.fileExists(atPath: dir.appendingPathComponent(n).path, isDirectory: &isDir), !isDir.boolValue { names.append(n) }
                }
            }
            call.resolve(["names": names])
        } catch { fail(call, error) }
    }

    @objc func stat(_ call: CAPPluginCall) {
        do {
            let url = try resolve(call.getString("path"))
            guard let attrs = try? FileManager.default.attributesOfItem(atPath: url.path) else { throw StorageFailure.notFound }
            call.resolve(["size": (attrs[.size] as? NSNumber)?.intValue ?? 0])
        } catch { fail(call, error) }
    }

    @objc func syncDir(_ call: CAPPluginCall) {
        do {
            let dir = try resolve(call.getString("dir") ?? "")
            let fd = open(dir.path, O_RDONLY)
            if fd >= 0 {
                fsync(fd)
                close(fd)
            }
            call.resolve()
        } catch { fail(call, error) }
    }

    @objc func freeSpace(_ call: CAPPluginCall) {
        let values = try? root.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey])
        call.resolve(["bytes": Int(values?.volumeAvailableCapacityForImportantUsage ?? 0)])
    }
}
