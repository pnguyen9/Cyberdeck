<script setup lang="ts">
import { useLocale } from '@cyberdeck/stage'
import CastDropZone from './CastDropZone.vue'
import { useEditorSurroundings } from './editorSurroundings'
import FoldedSection from './FoldedSection.vue'
import KindFilter from './KindFilter.vue'
import { useProjectModel } from './session/projectModel'
import { useCastTab } from './useCastTab'
import { useCyberdeckMessages } from '../i18n/useCyberdeckMessages'

const common = useCyberdeckMessages('common')
const text = useCyberdeckMessages('cast')
const locale = useLocale()
const { measureFontWidth, measurePicture } = useEditorSurroundings()
const {
    projectFraming,
    asProjectText,
    characters,
    backgrounds,
    illustrations,
    music,
    sounds,
    videos,
    dungeons,
    fonts,
    frames,
    unusedKept,
    hasNoEntries,
    missingText,
    sections,
    kindsPresent,
    filterKinds,
    kindShown,
    showKind,
    isShown,
    isOpen,
    toggleSection,
    heavyWarning,
    isDraggingOver,
    dragOver,
    dragLeave,
    drop,
    addFiles,
    removeUnused,
    setNameColor,
    setFraming,
    setDrawnFacing,
} = useCastTab({
    ...useProjectModel(),
    measureFontWidth,
    measurePicture,
    locale: () => locale.value,
    messages: () => text.value,
})
</script>

<template>
    <section class="cast">
        <CastDropZone
            :is-dragging-over="isDraggingOver"
            :heavy-warning="heavyWarning"
            @drag-over="dragOver"
            @drag-leave="dragLeave"
            @drop-files="drop"
            @choose-files="addFiles"
        />

        <p
            v-if="hasNoEntries"
            class="muted"
        >
            {{ text.nothingYet }}
        </p>
        <p
            v-else-if="missingText !== null"
            class="muted"
        >{{ missingText }}</p>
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
            :count="sections.characters.count"
            :missing-text="sections.characters.missingText"
            :open="isOpen('characters')"
            @toggle="toggleSection('characters', $event)"
        >
            <label
                class="framing muted project-framing"
                :title="text.framingHelp"
            >
                {{ text.projectFraming }}
                <select
                    :value="projectFraming"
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
                            <option value="project">{{ asProjectText }}</option>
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
                    v-if="character.note !== null"
                    class="muted entry"
                >{{ character.note }}</p>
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
                    <span :class="expression.fileStatus">{{ expression.fileText }}</span>
                </div>
            </div>
        </FoldedSection>

        <FoldedSection
            v-if="isShown('backgrounds')"
            class="cast-section"
            :title="text.backgrounds"
            :count="sections.backgrounds.count"
            :missing-text="sections.backgrounds.missingText"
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
                <span :class="background.fileStatus">{{ background.fileText }}</span>
            </div>
        </FoldedSection>

        <FoldedSection
            v-if="isShown('illustrations')"
            class="cast-section"
            :title="text.illustrations"
            :count="sections.illustrations.count"
            :missing-text="sections.illustrations.missingText"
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
                <span :class="illustration.fileStatus">{{ illustration.fileText }}</span>
            </div>
        </FoldedSection>

        <FoldedSection
            v-if="isShown('music')"
            class="cast-section"
            :title="text.music"
            :count="sections.music.count"
            :missing-text="sections.music.missingText"
            :open="isOpen('music')"
            @toggle="toggleSection('music', $event)"
        >
            <div
                v-for="track in music"
                :key="track.id"
                class="entry"
            >
                <span>{{ track.name }}</span>
                <span :class="track.fileStatus">{{ track.fileText }}</span>
            </div>
        </FoldedSection>

        <FoldedSection
            v-if="isShown('sounds')"
            class="cast-section"
            :title="text.sounds"
            :count="sections.sounds.count"
            :missing-text="sections.sounds.missingText"
            :open="isOpen('sounds')"
            @toggle="toggleSection('sounds', $event)"
        >
            <div
                v-for="sound in sounds"
                :key="sound.id"
                class="entry"
            >
                <span>{{ sound.name }}</span>
                <span :class="sound.fileStatus">{{ sound.fileText }}</span>
            </div>
        </FoldedSection>

        <FoldedSection
            v-if="isShown('videos')"
            class="cast-section"
            :title="text.videos"
            :count="sections.videos.count"
            :missing-text="sections.videos.missingText"
            :open="isOpen('videos')"
            @toggle="toggleSection('videos', $event)"
        >
            <div
                v-for="video in videos"
                :key="video.id"
                class="entry"
            >
                <span>{{ video.name }}</span>
                <span :class="video.fileStatus">{{ video.fileText }}</span>
                <span class="muted">{{ video.captionsText }}</span>
            </div>
        </FoldedSection>

        <FoldedSection
            v-if="isShown('dungeons')"
            class="cast-section"
            :title="text.dungeons"
            :count="sections.dungeons.count"
            :missing-text="sections.dungeons.missingText"
            :open="isOpen('dungeons')"
            @toggle="toggleSection('dungeons', $event)"
        >
            <p class="muted">{{ text.dungeonsHelp }}</p>
            <div
                v-for="dungeon in dungeons"
                :key="dungeon.id"
                class="dungeon"
            >
                <h3 class="dungeon-name">{{ dungeon.name }}</h3>
                <div
                    v-for="picture in dungeon.pictures"
                    :key="picture.key"
                    class="entry"
                >
                    <img
                        v-if="picture.imageUrl !== null"
                        class="thumbnail"
                        :class="{ wide: picture.isWide }"
                        :src="picture.imageUrl"
                        alt=""
                    >
                    <span
                        v-else
                        class="thumbnail empty"
                        :class="{ wide: picture.isWide }"
                    />
                    <span>{{ picture.name }} <span class="muted">{{ picture.placeText }}</span></span>
                    <span :class="picture.fileStatus">{{ picture.fileText }}</span>
                </div>
            </div>
        </FoldedSection>

        <FoldedSection
            v-if="isShown('frames')"
            class="cast-section"
            :title="text.frames"
            :count="sections.frames.count"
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
                <span>{{ frame.targetText }}</span>
                <span class="present">{{ frame.fileName }}</span>
            </div>
        </FoldedSection>

        <FoldedSection
            v-if="isShown('unusedKept')"
            class="cast-section unused"
            :title="text.notUsed"
            :count="sections.unusedKept.count"
            :missing-text="null"
            :open="isOpen('unusedKept')"
            @toggle="toggleSection('unusedKept', $event)"
        >
            <p class="muted">{{ text.notUsedHelp }}</p>
            <div
                v-for="unused in unusedKept"
                :key="unused.name.id"
                class="entry"
            >
                <span>{{ unused.description }}</span>
                <button
                    class="link-button"
                    @click="removeUnused(unused.name)"
                >{{ common.remove }}</button>
            </div>
        </FoldedSection>

        <FoldedSection
            v-if="isShown('fonts')"
            class="cast-section"
            :title="text.fonts"
            :count="sections.fonts.count"
            :missing-text="sections.fonts.missingText"
            :open="isOpen('fonts')"
            @toggle="toggleSection('fonts', $event)"
        >
            <p class="muted">{{ text.fontsHelp }}</p>
            <div
                v-for="font in fonts"
                :key="font.id"
                class="entry"
            >
                <code>{{ font.familyCss }}</code>
                <span :class="font.fileStatus">{{ font.fileText }} ·
                    {{ font.widthText }}</span>
            </div>
        </FoldedSection>
    </section>
</template>

<style scoped>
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

.dungeon-name {
  margin: 8px 0 2px;
  font-size: 13px;
  font-weight: 600;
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
