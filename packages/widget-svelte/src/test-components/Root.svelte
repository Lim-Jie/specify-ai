<script lang="ts">
  import type { Component } from "svelte";
  import type { WidgetOptions } from "@workspace/widget";
  import type { GetFeedbackReturn } from "../get-feedback.js";
  import { initSpecify } from "../init-specify.js";
  import Probe from "./Probe.svelte";

  let {
    options,
    probes = 1,
    onFeedback,
    child: Child,
  }: {
    options: WidgetOptions;
    probes?: number;
    onFeedback?: (feedback: GetFeedbackReturn) => void;
    child?: Component;
  } = $props();

  // svelte-ignore state_referenced_locally
  initSpecify(options);
</script>

{#if Child}
  <Child />
{:else}
  {#each Array.from({ length: probes }) as _, index (index)}
    <Probe {onFeedback} />
  {/each}
{/if}
