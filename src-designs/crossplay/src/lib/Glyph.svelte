<script lang="ts">
  // Original, generic input glyphs. No platform marks: a cursor, a fingertip, a pad outline,
  // a four-button diamond (with one button lit), a cross-shaped d-pad and a shoulder bumper.
  let { name, lit = "south" }: { name: "pointer" | "touch" | "controller" | "face" | "dpad" | "shoulder"; lit?: "south" | "east" } = $props();
</script>

<svg class="glyph glyph--{name}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
  {#if name === "pointer"}
    <path d="M6 3.5 18 13.2l-5.4.6 3.1 6-2.3 1.1-3.1-6.1L6 18.6z" fill="currentColor" />
  {:else if name === "touch"}
    <circle cx="12" cy="12" r="4.2" fill="currentColor" />
    <circle cx="12" cy="12" r="8.2" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".45" />
  {:else if name === "controller"}
    <path d="M7.2 7h9.6c2.3 0 3.6 1.4 4.1 3.6l1 4.6c.4 2-.9 3.3-2.4 3.3-1 0-1.8-.6-2.4-1.5L16 15.5H8l-1.1 1.5c-.6.9-1.4 1.5-2.4 1.5-1.5 0-2.8-1.3-2.4-3.3l1-4.6C3.6 8.4 4.9 7 7.2 7Z" fill="none" stroke="currentColor" stroke-width="1.6" />
    <path d="M7.5 10v3.6M5.7 11.8h3.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
    <circle cx="16.4" cy="10.6" r="1" fill="currentColor" /><circle cx="18.2" cy="12.4" r="1" fill="currentColor" />
  {:else if name === "face"}
    <circle cx="12" cy="5" r="3" fill="none" stroke="currentColor" stroke-width="1.5" />
    <circle cx="5" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.5" />
    <circle cx="19" cy="12" r="3" fill={lit === "east" ? "currentColor" : "none"} stroke="currentColor" stroke-width="1.5" />
    <circle cx="12" cy="19" r="3" fill={lit === "south" ? "currentColor" : "none"} stroke="currentColor" stroke-width="1.5" />
  {:else if name === "dpad"}
    <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" />
    <circle cx="12" cy="12" r="1.4" fill="currentColor" />
  {:else if name === "shoulder"}
    <path d="M4 15c1-4.5 4.4-7 8-7s7 2.5 8 7z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" />
  {/if}
</svg>
