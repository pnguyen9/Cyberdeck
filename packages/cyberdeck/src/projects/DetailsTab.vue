<script setup lang="ts">
import { useProjectModel } from './session/projectModel'
import { useDetailsTab } from './useDetailsTab'
import { useCyberdeckMessages } from '../i18n/useCyberdeckMessages'
import { useLocale } from '@cyberdeck/stage'

const text = useCyberdeckMessages('details')
const locale = useLocale()
const {
    description,
    credits,
    isTranslation,
    nameInLanguage,
    descriptionInLanguage,
    labels,
    coverUrl,
    hasCover,
    cutCover,
    heavyCover,
    save,
    chooseCover,
    removeCover,
    measureCover,
} = useDetailsTab({
    ...useProjectModel(),
    messages: () => text.value,
    locale: () => locale.value,
})

function onCoverLoad(event: Event) {
    const { naturalWidth, naturalHeight } = event.target as HTMLImageElement

    measureCover(naturalWidth, naturalHeight)
}
</script>

<template>
    <section class="details">
        <p class="muted">{{ text.intro }}</p>
        <label class="field">
            <span>{{ text.description }}</span>
            <textarea
                v-model="description"
                class="text-input"
                rows="4"
                @change="save('description')"
            />
        </label>
        <template v-if="isTranslation">
            <label class="field">
                <span>{{ labels.name }}</span>
                <input
                    v-model="nameInLanguage"
                    class="text-input"
                    @change="save('name')"
                >
            </label>
            <label class="field">
                <span>{{ labels.description }}</span>
                <textarea
                    v-model="descriptionInLanguage"
                    class="text-input"
                    rows="4"
                    @change="save('descriptionIn')"
                />
            </label>
        </template>
        <label class="field">
            <span>{{ text.credits }}</span>
            <textarea
                v-model="credits"
                class="text-input"
                rows="6"
                @change="save('credits')"
            />
        </label>

        <div class="field">
            <span>{{ text.cover }}</span>
            <div class="cover-row">
                <div
                    class="cover"
                    :class="{ empty: coverUrl === null }"
                >
                    <img
                        v-if="coverUrl !== null"
                        :src="coverUrl"
                        :alt="text.coverAlt"
                        @load="onCoverLoad"
                    >
                    <span
                        v-else
                        class="muted"
                    >{{ text.noCover }}</span>
                </div>
                <div class="cover-actions">
                    <label class="button file-button">
                        {{ text.chooseCover }}
                        <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/avif,image/gif,image/svg+xml,.png,.jpg,.jpeg,.webp,.avif,.gif,.svg"
                            @change="chooseCover(($event.target as HTMLInputElement).files)"
                        >
                    </label>
                    <button
                        v-if="hasCover"
                        class="link-button"
                        @click="removeCover"
                    >{{ text.removeCover }}</button>
                    <span class="muted">{{ text.coverRatio }}</span>
                    <span
                        v-if="cutCover !== null"
                        class="warning"
                        role="note"
                    >{{ text.coverCut({ width: cutCover.width, height: cutCover.height }) }}</span>
                    <span
                        v-if="heavyCover !== null"
                        class="warning"
                        role="note"
                    >{{ text.coverHeavy({ width: heavyCover.width, height: heavyCover.height }) }}</span>
                </div>
            </div>
        </div>
    </section>
</template>

<style scoped>
.details {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 720px;
}

.cover-row {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}

.cover {
  display: grid;
  place-items: center;
  width: 240px;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border-radius: 6px;
  background: var(--look-surface);
}

.cover.empty {
  border: 1px dashed var(--look-border-colour);
}

.cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover-actions {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}

.warning {
  color: var(--look-warning);
}

p {
  margin: 0;
}
</style>
