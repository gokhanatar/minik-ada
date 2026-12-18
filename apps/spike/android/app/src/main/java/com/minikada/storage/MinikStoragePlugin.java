package com.minikada.storage;

import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.channels.FileChannel;
import java.nio.file.StandardOpenOption;
import java.util.Arrays;

/**
 * Minik Ada native file layer (docs/39 §3.4). Provides fsync, atomic rename and free space queries
 * that the stock Filesystem plugin does not. Root: files/minik/.
 * Paths are relative to the root; ".." and absolute paths are rejected.
 */
@CapacitorPlugin(name = "MinikStorage")
public class MinikStoragePlugin extends Plugin {

    private File root() {
        File r = new File(getContext().getFilesDir(), "minik");
        if (!r.exists()) r.mkdirs();
        return r;
    }

    private File resolve(String rel) throws IOException {
        if (rel == null || rel.startsWith("/") || rel.contains("..") || rel.contains("\\")) throw new IOException("invalid path");
        return new File(root(), rel);
    }

    private void writeBytes(File f, byte[] data, boolean append, boolean sync) throws IOException {
        File parent = f.getParentFile();
        if (parent != null && !parent.exists()) parent.mkdirs();
        try (FileOutputStream out = new FileOutputStream(f, append)) {
            out.write(data);
            out.flush();
            if (sync) out.getFD().sync();
        }
    }

    private void fail(PluginCall call, Exception e) {
        String msg = String.valueOf(e.getMessage());
        String code = (e instanceof FileNotFoundException) ? "NOT_FOUND" : (msg.contains("ENOSPC") || msg.contains("No space")) ? "NO_SPACE" : "IO";
        call.reject(msg, code);
    }

    @PluginMethod
    public void write(PluginCall call) {
        try {
            writeBytes(resolve(call.getString("path")), Base64.decode(call.getString("data", ""), Base64.NO_WRAP), false, Boolean.TRUE.equals(call.getBoolean("sync", false)));
            call.resolve();
        } catch (Exception e) {
            fail(call, e);
        }
    }

    @PluginMethod
    public void append(PluginCall call) {
        try {
            writeBytes(resolve(call.getString("path")), Base64.decode(call.getString("data", ""), Base64.NO_WRAP), true, Boolean.TRUE.equals(call.getBoolean("sync", false)));
            call.resolve();
        } catch (Exception e) {
            fail(call, e);
        }
    }

    @PluginMethod
    public void read(PluginCall call) {
        try {
            File f = resolve(call.getString("path"));
            if (!f.exists()) throw new FileNotFoundException("not found");
            byte[] data = new byte[(int) f.length()];
            try (RandomAccessFile raf = new RandomAccessFile(f, "r")) {
                raf.readFully(data);
            }
            JSObject ret = new JSObject();
            ret.put("data", Base64.encodeToString(data, Base64.NO_WRAP));
            call.resolve(ret);
        } catch (Exception e) {
            fail(call, e);
        }
    }

    @PluginMethod
    public void rename(PluginCall call) {
        try {
            File from = resolve(call.getString("from"));
            File to = resolve(call.getString("to"));
            if (!from.exists()) throw new FileNotFoundException("not found");
            // On the same file system rename(2) is atomic and replaces the target.
            if (!from.renameTo(to)) throw new IOException("rename failed");
            call.resolve();
        } catch (Exception e) {
            fail(call, e);
        }
    }

    @PluginMethod
    public void remove(PluginCall call) {
        try {
            File f = resolve(call.getString("path"));
            if (f.exists() && !f.delete()) throw new IOException("delete failed");
            call.resolve();
        } catch (Exception e) {
            fail(call, e);
        }
    }

    @PluginMethod
    public void list(PluginCall call) {
        try {
            String dir = call.getString("dir", "");
            File d = dir.isEmpty() ? root() : resolve(dir);
            JSArray names = new JSArray();
            String[] entries = d.isDirectory() ? d.list() : new String[0];
            if (entries != null) {
                Arrays.sort(entries);
                for (String n : entries) if (new File(d, n).isFile()) names.put(n);
            }
            JSObject ret = new JSObject();
            ret.put("names", names);
            call.resolve(ret);
        } catch (Exception e) {
            fail(call, e);
        }
    }

    @PluginMethod
    public void stat(PluginCall call) {
        try {
            File f = resolve(call.getString("path"));
            if (!f.exists()) throw new FileNotFoundException("not found");
            JSObject ret = new JSObject();
            ret.put("size", f.length());
            call.resolve(ret);
        } catch (Exception e) {
            fail(call, e);
        }
    }

    @PluginMethod
    public void syncDir(PluginCall call) {
        try {
            String dir = call.getString("dir", "");
            File d = dir.isEmpty() ? root() : resolve(dir);
            if (d.isDirectory() && android.os.Build.VERSION.SDK_INT >= 26) {
                try (FileChannel ch = FileChannel.open(d.toPath(), StandardOpenOption.READ)) {
                    ch.force(true);
                } catch (IOException ignored) {
                    // Some file systems do not support directory fsync; rename is still atomic.
                }
            }
            call.resolve();
        } catch (Exception e) {
            fail(call, e);
        }
    }

    @PluginMethod
    public void freeSpace(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("bytes", root().getUsableSpace());
        call.resolve(ret);
    }
}
