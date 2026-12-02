import { h } from 'vue'
import type { Preview } from '@storybook-vue/nuxt'
import ThreadbareScope from '../app/components/Threadbare/Scope.vue'

// Stories of a Threadbare tool's pieces (the Threadbare Tools group, and
// Pixel Stitch's own components) render inside the tool's root, as in the
// app, so they show the tool's look rather than the platform's.
const inThreadbareTool = (title: string) => title.startsWith('Threadbare Tools/') || title.startsWith('Components/PixelStitch/')

const preview: Preview = {
  parameters: {
    controls: {
      matchers: {
       color: /(background|color)$/i,
       date: /Date$/i,
      },
    },
  },
  decorators: [
    (story, context) => {
      if (!inThreadbareTool(context.title)) return story()
      return { render: () => h(ThreadbareScope, { class: 'p-6' }, () => h(story())) }
    }
  ]
};

export default preview;