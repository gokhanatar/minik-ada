/**
 * Babylon side-effect modules (docs/37 §3.12: initial bundle <= 1.5 MB).
 *
 * A root import of `@babylonjs/core` would pull the whole engine into the bundle (10 MB). We now use subpath
 * imports, so the pieces that register via side effects (shader registrations, scene components,
 * engine extensions) are listed EXPLICITLY here. If a new feature throws an "unregistered shader/extension" error,
 * the relevant module is added here.
 */
import "@babylonjs/core/Shaders/postprocess.vertex.js";
import "@babylonjs/core/Shaders/pass.fragment.js";
