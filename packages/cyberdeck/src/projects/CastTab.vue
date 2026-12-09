<script setup lang="ts">
import { unusedNames, type Facing, type Framing, type UnusedName } from '@cyberdeck/core'
import { useLocale, useMessages } from '@cyberdeck/stage'
import { computed, ref, shallowRef, watch } from 'vue'
import { castMessages } from '../i18n/castMessages'
import { commonMessages } from '../i18n/commonMessages'
import { readGivenFiles } from './givenFiles'
import { useProjectModel } from './projectModel'
import type { FileMatch } from './openProject'
import FoldedSection from './FoldedSection.vue'
import { useFoldedSections } from './foldedSections'
import KindFilter from './KindFilter.vue'
import { useEditorSurroundings } from './editorSurroundings'

const { open, project, everyText, act } = useProjectModel()
const common = useMessages(commonMessages)
const locale = useLocale()
const { measureFontWidth } = useEditorSurroundings()
const text = useMessages(castMessages)
const isDraggingOver = ref(false)
/** Addresses of the image files, for thumbnails. */
const imageUrls = shallowRef<ReadonlyMap<string, string>>(new Map())

watch(project, async current => {
  const urls = new Map<string, string>()
  for (const asset of current.assets.filter(candidate => candidate.mediaType.startsWith('image/'))) {
    urls.set(asset.id, await open.assetUrl(asset.id))
  }
  imageUrls.value = urls
}, { immediate: true })

/** The files the drop area offers to choose: pictures, sounds, videos, captions, fonts and ZIP files. */
const ACCEPTED_FILES = [
  'image/*,audio/*,video/mp4,video/webm',
  '.png,.jpg,.jpeg,.webp,.avif,.gif,.svg',
  '.ogg,.mp3,.wav,.flac,.m4a,.weba',
  '.webm,.mp4,.vtt',
  '.woff2,.woff,.ttf,.otf,.zip',
].join(',')

const fileOf = (assetId: string | null) => project.value.assets.find(asset => asset.id === assetId) ?? null
const entry = (id: string, name: string, assetId: string | null) => ({
  id,
  name,
  file: fileOf(assetId),
  imageUrl: assetId === null ? null : (imageUrls.value.get(assetId) ?? null),
})

const characters = computed(() => project.value.characters.map(character => ({
  id: character.id,
  name: character.name,
  drawnFacing: character.drawnFacing ?? 'viewer',
  nameColor: character.nameColor ?? null,
  framing: character.framing ?? 'project',
  /** The character whose pictures it shows, `[character: card1 = card]`: its own wait for no file. */
  lenderName: project.value.characters.find(candidate => candidate.id === character.picturesFrom)?.name ?? null,
  expressions: character.picturesFrom === undefined
    ? character.expressions.map(expression => entry(expression.id, expression.name, expression.assetId))
    : [],
})))
const backgrounds = computed(() => project.value.backgrounds.map(background => entry(background.id, background.name, background.assetId)))
const music = computed(() => project.value.music.map(track => entry(track.id, track.name, track.assetId)))
const sounds = computed(() => project.value.sounds.map(sound => entry(sound.id, sound.name, sound.assetId)))
const illustrations = computed(() =>
  project.value.illustrations.map(illustration => entry(illustration.id, illustration.name, illustration.assetId)),
)
const videos = computed(() =>
  project.value.videos.map(video => ({ ...entry(video.id, video.name, video.assetId), captions: fileOf(video.captionsAssetId ?? null) })),
)
const fonts = computed(() => project.value.fonts.map(font => ({ ...entry(font.id, font.name, font.assetId), widthScale: font.widthScale })))
const missingCount = computed(() => [
  ...characters.value.flatMap(character => character.expressions),
  ...backgrounds.value,
  ...illustrations.value,
  ...music.value,
  ...sounds.value,
  ...videos.value,
].filter(candidate => candidate.file === null).length)

/** Entries the story names no longer, which keep a file or a setting: removed only when the author says so. */
const unusedKept = computed(() => unusedNames(project.value, everyText.value).filter(name => name.isKept))
const characterNameOf = (characterId: string) => project.value.characters.find(character => character.id === characterId)?.name ?? '?'
const describeUnused = (name: UnusedName) =>
  name.kind === 'expression'
    ? text.value.unusedExpression(characterNameOf(name.characterId), name.name)
    : text.value.unusedEntry(name.kind, name.name)

function removeUnused(name: UnusedName) {
  void act(() => open.removeUnusedName(name), text.value.unusedRemoved(describeUnused(name)))
}

/** Each kind of file in a section of its own, folded until opened. A filter shows one kind alone. */
type SectionKind = 'characters' | 'backgrounds' | 'illustrations' | 'music' | 'sounds' | 'videos' | 'frames' | 'unusedKept' | 'fonts'
const SECTION_TITLES = {
  characters: 'characters',
  backgrounds: 'backgrounds',
  illustrations: 'illustrations',
  music: 'music',
  sounds: 'sounds',
  videos: 'videos',
  frames: 'frames',
  unusedKept: 'notUsed',
  fonts: 'fonts',
} as const
const counts = computed((): Record<SectionKind, number> => ({
  characters: characters.value.length,
  backgrounds: backgrounds.value.length,
  illustrations: illustrations.value.length,
  music: music.value.length,
  sounds: sounds.value.length,
  videos: videos.value.length,
  frames: frames.value.length,
  unusedKept: unusedKept.value.length,
  fonts: fonts.value.length,
}))
const kindsPresent = computed(() => (Object.keys(counts.value) as SectionKind[]).filter(kind => counts.value[kind] > 0))
const { kindShown, showKind, isShown, isOpen, toggleSection } = useFoldedSections(kindsPresent)
const filterKinds = computed(() => kindsPresent.value.map(kind => ({ kind, label: text.value[SECTION_TITLES[kind]] })))
/** "3 without a file", for the title of a section whose entries lack some. */
const missingText = (entries: readonly { file: unknown }[]) => {
  const missing = entries.filter(candidate => candidate.file === null).length
  return missing === 0 ? null : text.value.withoutFile(missing)
}

async function addFiles(fileList: FileList | null | undefined) {
  const files = await readGivenFiles(fileList)
  if (files.length === 0) {
    return
  }
  let report = ''
  await act(async () => {
    const matches = await open.addFiles(files, measureFontWidth, locale.value)
    const used = matches.flatMap(match => match.entry === null ? [] : [{ fileName: match.fileName, entry: match.entry }])
    const unused = (reason: FileMatch['unused']) =>
      matches.filter(match => match.entry === null && match.unused === reason).map(match => match.fileName)
    const noEntry = unused('noEntry')
    const unknownKind = unused('unknownKind')
    report = [
      used.length === 0 ? '' : text.value.filesAdded(used.length, used.map(match => `${match.fileName} → ${match.entry}`).join(', ')),
      noEntry.length === 0 ? '' : text.value.filesUnused(noEntry),
      unknownKind.length === 0 ? '' : text.value.filesNotPlayed(unknownKind),
    ].filter(sentence => sentence !== '').join(' ')
  }, () => report)
}

function onDrop(event: DragEvent) {
  isDraggingOver.value = false
  void addFiles(event.dataTransfer?.files)
}

function setNameColor(characterId: string, color: string | null) {
  void act(() => open.setNameColor(characterId, color))
}

/**
 * How a character's pictures are drawn, or `project` to draw them as the project does. With no
 * character, the project's own way.
 */
function setFraming(characterId: string | null, value: string) {
  const framing: Framing | null = value === 'fullBody' || value === 'upperBody' ? value : null
  void act(() => open.setFraming(characterId, framing))
}

/** The frames of the text box and the name plate, when the project has their pictures. */
const frames = computed(() => (['textBox', 'namePlate'] as const).flatMap(frame => {
  const file = fileOf(project.value.frames[frame])
  const assetId = project.value.frames[frame]
  return file === null ? [] : [{ frame, file, imageUrl: assetId === null ? null : imageUrls.value.get(assetId) ?? null }]
}))

function setDrawnFacing(characterId: string, value: string) {
  const facing: Facing | null = value === 'left' || value === 'right' ? value : null
  void act(() => open.setDrawnFacing(characterId, facing))
}
</script>

<template>
  <section class="cast">
    <label
      class="drop-zone"
      :class="{ dragging: isDraggingOver }"
      @dragover.prevent="isDraggingOver = true"
      @dragleave="isDraggingOver = false"
      @drop.prevent="onDrop"
    >
      <input
        class="file-input"
        type="file"
        multiple
        :accept="ACCEPTED_FILES"
        @change="addFiles(($event.target as HTMLInputElement).files)"
      >
      <strong>{{ text.dropTitle }}</strong>
      <span class="muted">{{ text.dropHelpStart }} <code>rooftop.jpg</code>, <code>marie-smile.png</code>, <code>calm.ogg</code>,
        <code>door.ogg</code>, <code>opening.webm</code> {{ text.dropHelpCaptions }}
        <code>opening.vtt</code>{{ text.dropHelpMiddle }}<code>.woff2</code>, <code>.woff</code>,
        <code>.ttf</code>, <code>.otf</code>{{ text.dropHelpEnd }}</span>
    </label>

    <p
      v-if="characters.length + backgrounds.length + illustrations.length + music.length + sounds.length + videos.length === 0"
      class="muted"
    >
      {{ text.nothingYet }}
    </p>
    <p
      v-else-if="missingCount > 0"
      class="muted"
    >{{ text.missingFiles(missingCount) }}</p>
    <KindFilter
      v-if="kindsPresent.length > 1"
      :kinds="filterKinds"
      :shown="kindShown"
      :all-label="text.allKinds"
      @show="showKind"
    />

    <FoldedSection
      v-if="isShown('characters')"
      class="cast-section"
      :title="text.characters"
      :count="counts.characters"
      :missing-text="missingText(characters.flatMap(character => character.expressions))"
      :open="isOpen('characters')"
      @toggle="toggleSection('characters', $event)"
    >
      <label
        class="framing muted project-framing"
        :title="text.framingHelp"
      >
        {{ text.projectFraming }}
        <select
          :value="project.characterFraming ?? 'fullBody'"
          @change="setFraming(null, ($event.target as HTMLSelectElement).value)"
        >
          <option value="fullBody">{{ text.framings.fullBody }}</option>
          <option value="upperBody">{{ text.framings.upperBody }}</option>
        </select>
      </label>
      <div
        v-for="character in characters"
        :key="character.id"
        class="group"
      >
        <div class="group-name">
          {{ character.name }}
          <label
            class="framing muted"
            :title="text.framingHelp"
          >
            {{ text.framing }}
            <select
              :value="character.framing"
              @change="setFraming(character.id, ($event.target as HTMLSelectElement).value)"
            >
              <option value="project">{{ text.framingAsProject(text.framings[project.characterFraming ?? 'fullBody']) }}</option>
              <option value="fullBody">{{ text.framings.fullBody }}</option>
              <option value="upperBody">{{ text.framings.upperBody }}</option>
            </select>
          </label>
          <label class="drawn-facing muted">
            {{ text.nameColor }}
            <input
              type="color"
              :value="character.nameColor ?? '#9eeaff'"
              @change="setNameColor(character.id, ($event.target as HTMLInputElement).value)"
            >
            <button
              v-if="character.nameColor !== null"
              class="link-button"
              @click="setNameColor(character.id, null)"
            >{{ text.plateColor }}</button>
          </label>
          <label class="drawn-facing muted">
            {{ text.drawnFacing }}
            <select
              :value="character.drawnFacing"
              @change="setDrawnFacing(character.id, ($event.target as HTMLSelectElement).value)"
            >
              <option value="viewer">{{ text.facingViewer }}</option>
              <option value="left">{{ text.facingLeft }}</option>
              <option value="right">{{ text.facingRight }}</option>
            </select>
          </label>
        </div>
        <p
          v-if="character.lenderName !== null"
          class="muted entry"
        >{{ text.showsPicturesOf(character.lenderName) }}</p>
        <p
          v-else-if="character.expressions.length === 0"
          class="muted entry"
        >{{ text.speaksOnly }}</p>
        <div
          v-for="expression in character.expressions"
          :key="expression.id"
          class="entry"
        >
          <img
            v-if="expression.imageUrl !== null"
            class="thumbnail"
            :src="expression.imageUrl"
            alt=""
          >
          <span
            v-else
            class="thumbnail empty"
          />
          <span>{{ expression.name }}</span>
          <span :class="expression.file === null ? 'missing' : 'present'">{{ expression.file?.fileName ?? text.noFile }}</span>
        </div>
      </div>
    </FoldedSection>

    <FoldedSection
      v-if="isShown('backgrounds')"
      class="cast-section"
      :title="text.backgrounds"
      :count="counts.backgrounds"
      :missing-text="missingText(backgrounds)"
      :open="isOpen('backgrounds')"
      @toggle="toggleSection('backgrounds', $event)"
    >
      <div
        v-for="background in backgrounds"
        :key="background.id"
        class="entry"
      >
        <img
          v-if="background.imageUrl !== null"
          class="thumbnail wide"
          :src="background.imageUrl"
          alt=""
        >
        <span
          v-else
          class="thumbnail wide empty"
        />
        <span>{{ background.name }}</span>
        <span :class="background.file === null ? 'missing' : 'present'">{{ background.file?.fileName ?? text.noFile }}</span>
      </div>
    </FoldedSection>

    <FoldedSection
      v-if="isShown('illustrations')"
      class="cast-section"
      :title="text.illustrations"
      :count="counts.illustrations"
      :missing-text="missingText(illustrations)"
      :open="isOpen('illustrations')"
      @toggle="toggleSection('illustrations', $event)"
    >
      <div
        v-for="illustration in illustrations"
        :key="illustration.id"
        class="entry"
      >
        <img
          v-if="illustration.imageUrl !== null"
          class="thumbnail wide"
          :src="illustration.imageUrl"
          alt=""
        >
        <span
          v-else
          class="thumbnail wide empty"
        />
        <span>{{ illustration.name }}</span>
        <span :class="illustration.file === null ? 'missing' : 'present'">{{ illustration.file?.fileName ?? text.noFile }}</span>
      </div>
    </FoldedSection>

    <FoldedSection
      v-if="isShown('music')"
      class="cast-section"
      :title="text.music"
      :count="counts.music"
      :missing-text="missingText(music)"
      :open="isOpen('music')"
      @toggle="toggleSection('music', $event)"
    >
      <div
        v-for="track in music"
        :key="track.id"
        class="entry"
      >
        <span>{{ track.name }}</span>
        <span :class="track.file === null ? 'missing' : 'present'">{{ track.file?.fileName ?? text.noFile }}</span>
      </div>
    </FoldedSection>

    <FoldedSection
      v-if="isShown('sounds')"
      class="cast-section"
      :title="text.sounds"
      :count="counts.sounds"
      :missing-text="missingText(sounds)"
      :open="isOpen('sounds')"
      @toggle="toggleSection('sounds', $event)"
    >
      <div
        v-for="sound in sounds"
        :key="sound.id"
        class="entry"
      >
        <span>{{ sound.name }}</span>
        <span :class="sound.file === null ? 'missing' : 'present'">{{ sound.file?.fileName ?? text.noFile }}</span>
      </div>
    </FoldedSection>

    <FoldedSection
      v-if="isShown('videos')"
      class="cast-section"
      :title="text.videos"
      :count="counts.videos"
      :missing-text="missingText(videos)"
      :open="isOpen('videos')"
      @toggle="toggleSection('videos', $event)"
    >
      <div
        v-for="video in videos"
        :key="video.id"
        class="entry"
      >
        <span>{{ video.name }}</span>
        <span :class="video.file === null ? 'missing' : 'present'">{{ video.file?.fileName ?? text.noFile }}</span>
        <span class="muted">{{ video.captions === null ? text.noCaptions : text.captions(video.captions.fileName) }}</span>
      </div>
    </FoldedSection>

    <FoldedSection
      v-if="isShown('frames')"
      class="cast-section"
      :title="text.frames"
      :count="counts.frames"
      :missing-text="null"
      :open="isOpen('frames')"
      @toggle="toggleSection('frames', $event)"
    >
      <p class="muted">{{ text.framesHelp }}</p>
      <div
        v-for="frame in frames"
        :key="frame.frame"
        class="entry"
      >
        <img
          v-if="frame.imageUrl !== null"
          class="thumbnail wide"
          :src="frame.imageUrl"
          alt=""
        >
        <span>{{ text.frameTarget(frame.frame) }}</span>
        <span class="present">{{ frame.file.fileName }}</span>
      </div>
    </FoldedSection>

    <FoldedSection
      v-if="isShown('unusedKept')"
      class="cast-section unused"
      :title="text.notUsed"
      :count="counts.unusedKept"
      :missing-text="null"
      :open="isOpen('unusedKept')"
      @toggle="toggleSection('unusedKept', $event)"
    >
      <p class="muted">{{ text.notUsedHelp }}</p>
      <div
        v-for="name in unusedKept"
        :key="name.id"
        class="entry"
      >
        <span>{{ describeUnused(name) }}</span>
        <button
          class="link-button"
          @click="removeUnused(name)"
        >{{ common.remove }}</button>
      </div>
    </FoldedSection>

    <FoldedSection
      v-if="isShown('fonts')"
      class="cast-section"
      :title="text.fonts"
      :count="counts.fonts"
      :missing-text="missingText(fonts)"
      :open="isOpen('fonts')"
      @toggle="toggleSection('fonts', $event)"
    >
      <p class="muted">{{ text.fontsHelp }}</p>
      <div
        v-for="font in fonts"
        :key="font.id"
        class="entry"
      >
        <code>font-family: "{{ font.name }}"</code>
        <span :class="font.file === null ? 'missing' : 'present'">{{ font.file?.fileName ?? text.noFile }} ·
          {{ text.fontWidth(Math.round(font.widthScale * 100)) }}</span>
      </div>
    </FoldedSection>
  </section>
</template>

<style scoped>
.drop-zone {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 20px;
  border: 2px dashed var(--look-border-colour);
  border-radius: 8px;
  cursor: pointer;
}

.drop-zone.dragging,
.drop-zone:focus-within {
  border-color: var(--look-accent);
}

.file-input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}

.group {
  margin-bottom: 12px;
}

.group-name {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  font-weight: 600;
}

.drawn-facing,
.framing {
  font-size: 14px;
  font-weight: 400;
}

.drawn-facing select,
.framing select {
  margin-left: 4px;
  padding: 2px 4px;
  border: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
  border-radius: 4px;
  background: var(--look-surface);
  font: inherit;
  color: var(--look-text);
}

.entry {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  padding: 4px 0 4px 12px;
}

.entry:not(:has(.thumbnail)) {
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
}

.thumbnail {
  width: 32px;
  height: 48px;
  border-radius: 4px;
  background: var(--look-ground);
  object-fit: contain;
}

.thumbnail.wide {
  width: 64px;
  height: 36px;
  object-fit: cover;
}

.thumbnail.empty {
  display: inline-block;
  border: 1px dashed var(--look-border-colour);
}

.present {
  color: var(--look-success);
  overflow-wrap: anywhere;
}

.missing {
  color: var(--look-muted);
}

p {
  margin: 12px 0 0;
}
</style>
