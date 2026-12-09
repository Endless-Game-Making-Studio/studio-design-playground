import type { Meta, StoryObj } from '@nuxtjs/storybook'
import StartScreen from './StartScreen.vue'
import { seedProjects, withProjects } from './storyProjects'

// The projects here never touch storage, so every thumbnail is the empty box
// (ProjectThumbnail's own stories show compositions).
const meta = {
  title: 'Threadbare Tools/PatchWorkShop/StartScreen',
  component: StartScreen,
  tags: ['autodocs'],
  decorators: [withProjects({ height: 'h-[784px]' })]
} satisfies Meta<typeof StartScreen>

export default meta
type Story = StoryObj<typeof meta>

// A first visit: nothing saved yet (Figma 6044:7034).
export const Empty: Story = {}

// Saved projects, newest first, the open ones marked "Open" (Figma 6044:7162).
export const SeveralProjects: Story = {
  decorators: [withProjects({ height: 'h-[784px]', seed: seedProjects(['cottage', 'hut'], null) })]
}

// Phone width: the date gives way before the name.
export const Narrow: Story = {
  decorators: [withProjects({ width: 'w-[390px]', height: 'h-[784px]', seed: seedProjects(['cottage'], null) })]
}
