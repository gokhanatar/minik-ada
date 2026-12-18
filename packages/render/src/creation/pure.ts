/**
 * Babylon-free creation baking entry (`@minik/render/creation-bake`): the Web Worker and pure
 * tests import this; the main package entry loads Babylon.
 */
export * from "./bake";
export * from "./overlay";
export * from "./motion-math";
export * from "./worker";
export * from "./instances";
export * from "./library";
export { LruCache } from "../thumbs/lru";
export * from "../thumbs/framing";
export * from "../thumbs/character-part";
export * from "../thumbs/thumbnail-service";
export { VisualLibrary, isCreationRef, tupleRef, CREATION_REF_RE, type CreationSource, type RecipeSource } from "../objects/visual";
