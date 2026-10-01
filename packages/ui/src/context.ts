import { getContext, setContext } from "svelte";
import type { UiModel } from "./model.svelte";

const KEY = Symbol("minik-ui");

export function provideModel(m: UiModel): void {
  setContext(KEY, m);
}

export function useModel(): UiModel {
  return getContext<UiModel>(KEY);
}
