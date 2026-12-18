<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { DOWNLOADS_ADDRESS, GUIDE_ADDRESS, LICENSE_ADDRESS, REPOSITORY_ADDRESS, useAboutApp } from '../app/aboutApp'
import { useModalDialog } from '../app/modalDialog'
import { isHosted } from '../shared/howItRuns'
import { useLocale } from '../i18n/locale'
import { useStageMessages } from '../i18n/messages'
import { aroundValue } from '../i18n/messageWords'

/**
 * The foot of an application's first screen: its version and the About panel, and what a web host's
 * browser may do to its data. The offer of a new version is `NewVersionBar`'s, at the top.
 */
const about = useAboutApp()
const messages = useStageMessages()
/** The license's sentence around its name, which links to the license. */
const license = computed(() => aroundValue(messages.value.about.license, 'license'))
const locale = useLocale()
const opener = useTemplateRef<HTMLButtonElement>('opener')
const { isOpen, backdrop, open, close, onClose } = useModalDialog(useTemplateRef<HTMLDialogElement>('dialog'), { afterClose: () => opener.value?.focus() })
</script>

<template>
    <footer
        v-if="about !== null"
        class="about-app"
    >
        <p
            v-if="isHosted(about.howItRuns)"
            class="may-erase"
        ><strong>{{ messages.about.mayErase }}</strong> {{ about.keepSafe[locale] }}</p>
        <p class="version-line">
            <span class="version">{{ about.name }} {{ about.version }}</span>
            · <button
                ref="opener"
                class="about-button"
                type="button"
                aria-haspopup="dialog"
                @click="open"
            >{{ messages.about.about }}</button>
        </p>

        <dialog
            v-if="isOpen"
            ref="dialog"
            class="about-panel"
            aria-labelledby="about-app-title"
            @close="onClose"
            @pointerdown="backdrop.onPointerDown"
            @click="backdrop.onClick"
        >
            <h2 id="about-app-title">{{ messages.about.aboutApp({ name: about.name }) }}</h2>
            <p class="about-version">{{ messages.about.version({ version: about.version }) }}</p>
            <div class="runs">
                <p>{{ messages.about.runs[about.howItRuns] }}</p>
                <p>{{ messages.about.data[about.howItRuns] }}</p>
            </div>
            <div
                v-if="about.howItRuns === 'web'"
                class="install"
            >
                <p>{{ messages.about.install.intro }}</p>
                <ul>
                    <li
                        v-for="step in messages.about.install.steps"
                        :key="step"
                    >{{ step }}</li>
                </ul>
                <p>{{ messages.about.install.note }}</p>
            </div>
            <template v-if="about.aboutLinks === 'project'">
                <p>
                    {{ license.before }}<a
                        :href="LICENSE_ADDRESS"
                        target="_blank"
                        rel="noopener noreferrer"
                    >{{ messages.about.licenseName }}<span class="new-tab">{{ messages.about.newTab }}</span></a>{{ license.after }}
                </p>
                <ul class="links">
                    <li><a
                        :href="GUIDE_ADDRESS"
                        target="_blank"
                        rel="noopener noreferrer"
                    >{{ messages.about.guide }}<span class="new-tab">{{ messages.about.newTab }}</span></a></li>
                    <li><a
                        :href="REPOSITORY_ADDRESS"
                        target="_blank"
                        rel="noopener noreferrer"
                    >{{ messages.about.repository }}<span class="new-tab">{{ messages.about.newTab }}</span></a></li>
                </ul>
            </template>
            <template v-else>
                <p>{{ messages.about.license({ license: messages.about.licenseName }) }}</p>
                <p v-if="about.aboutLinks === 'downloads'">
                    <a
                        :href="DOWNLOADS_ADDRESS"
                        target="_blank"
                        rel="noopener noreferrer"
                    >{{ messages.about.downloadLatest({ name: about.name }) }}<span class="new-tab">{{ messages.about.newTab }}</span></a>
                </p>
            </template>
            <button
                class="button close"
                type="button"
                @click="close"
            >{{ messages.about.close }}</button>
        </dialog>
    </footer>
</template>

<style scoped>
.about-app {
  margin-top: 40px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--look-muted);
}

.about-app p {
  margin: 0 0 4px;
}

.about-button {
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  color: inherit;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
}

.about-button:hover,
.about-button:focus-visible {
  color: var(--look-accent);
}

.about-button:focus-visible {
  outline: 2px solid var(--look-focus);
  outline-offset: 2px;
}

/* What the browser may do to the data, and how to keep it safe: a note to read, not small print. */
.about-app .may-erase {
  max-width: 70ch;
  margin: 0 0 12px;
  padding: 10px 14px;
  border: var(--look-control-border);
  border-radius: 8px;
  font-size: 15px;
  color: var(--look-text);
}

.about-panel {
  box-sizing: border-box;
  width: min(520px, calc(100vw / var(--interface-scale, 1) - 32px));
  padding: 24px;
  border: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
  border-radius: 8px;
  background: var(--look-ground);
  font: 15px/1.5 var(--look-font);
  color: var(--look-text);
}

.about-panel::backdrop {
  background: rgb(0 0 0 / 60%);
}

.about-panel h2 {
  margin: 0 0 12px;
  font-size: 20px;
}

.about-panel p {
  margin: 0 0 10px;
}

.runs p:first-child {
  margin-bottom: 2px;
}

.about-version {
  color: var(--look-accent);
  font-weight: 600;
}

.runs,
.install {
  color: var(--look-text-soft);
}

.about-panel a {
  color: var(--look-accent);
}

.about-panel a:focus-visible {
  outline: 2px solid var(--look-focus);
  outline-offset: 2px;
}

.new-tab {
  margin-left: 0.3em;
  font-size: 0.85em;
  color: var(--look-soft);
}

.install ul {
  margin: 0 0 10px;
  padding-left: 20px;
}

.install li + li {
  margin-top: 4px;
}

.links {
  margin: 0 0 10px;
  padding-left: 20px;
}

/* Below the last paragraph or the links alike. */
.close {
  margin-top: 6px;
}
</style>
