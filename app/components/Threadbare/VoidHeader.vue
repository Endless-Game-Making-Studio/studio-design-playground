<script setup lang="ts">
import voidArt from '~/assets/threadbare/void.png'
import logo from '~/assets/threadbare/thread-beside-text.png'

/**
 * The strip of Void across the top of a Threadbare tool: the project tabs on
 * the left (the default slot) and the Threadbare logo with the tool's name on
 * the right. The tab in front should join the bar below it: give it the panel
 * colour and let it reach 2 px past the header's bottom edge.
 */
defineProps<{
  /** The tool's name, set small under the logo. */
  toolName: string
}>()
</script>

<template>
  <header
    class="relative flex h-[74px] shrink-0 items-center gap-1 bg-tb-ink bg-cover bg-center px-4"
    :style="{ backgroundImage: `url(${voidArt})` }"
  >
    <div class="flex h-full min-w-0 flex-1 items-end gap-1 self-stretch">
      <slot />
    </div>

    <!-- The logo file carries a margin of empty canvas around the art; the
         box crops it to the art, 137 px wide, as the Figma does. -->
    <div class="relative flex h-[70px] w-[148px] shrink-0 flex-col justify-center">
      <div class="relative h-[46px] w-[137px] overflow-hidden">
        <img
          :src="logo"
          alt="Threadbare"
          class="absolute top-[-14.36%] left-[-10.18%] h-[126.73%] w-[117.53%] max-w-none drop-shadow-[0_2px_0_rgb(0_0_0/0.12)]"
        >
      </div>
      <!-- The name starts 92 px in, and a name too long to fit before the
           box's edge (where "Pixel Stitch" ends, 148.1 px) grows to the left
           instead: the auto margin holds a short name at the left, and once
           the name overflows it drops to zero and `justify-end` keeps its
           right edge in place. -->
      <div class="absolute top-[52px] left-[92px] -right-px flex justify-end">
        <p class="mr-auto font-jersey text-[13px] leading-none whitespace-nowrap text-white [text-shadow:0_0.5px_0_black]">
          {{ toolName }}
        </p>
      </div>
    </div>
  </header>
</template>
