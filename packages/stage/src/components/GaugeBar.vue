<script setup lang="ts">
import type { GaugeRow } from '../player/gaugeLayout'

/**
 * A counter shown as a bar, in a corner of the stage or on a party card: its label, its numbers when it shows them,
 * and the bar sliding to what the counter holds, at once for players who ask for less motion.
 */
defineProps<{ gauge: GaugeRow }>()
</script>

<template>
    <div
        class="gauge"
        role="meter"
        :aria-label="gauge.label"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="gauge.percent"
        :aria-valuetext="gauge.valueText"
    >
        <div class="heading">
            <span class="label">{{ gauge.label }}</span>
            <span
                v-if="gauge.numbers !== null"
                class="numbers"
            >{{ gauge.numbers.held }} / {{ gauge.numbers.maximum }}</span>
        </div>
        <div class="track">
            <div
                class="fill"
                :style="{ transform: `scaleX(${gauge.share})`, background: gauge.barColor }"
            />
        </div>
    </div>
</template>

<style scoped>
.gauge {
  padding: 14px 20px 18px;
  border-radius: 16px;
  background: rgb(10 12 20 / 0.78);
  box-shadow: 0 6px 24px rgb(0 0 0 / 0.35);
  color: #f2f4f8;
  font-family: Gelasio, Georgia, 'Times New Roman', serif;
}

/* Read whole: a long label takes as many lines as it needs, the numbers under it once it leaves them no room. */
.heading {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: baseline;
  gap: 0 8px;
  margin-bottom: 10px;
  font-size: calc(30px * var(--text-scale, 1));
}

.label {
  min-width: 0;
  overflow-wrap: anywhere;
}

.numbers {
  flex: none;
  margin-left: auto;
  font-variant-numeric: tabular-nums;
  opacity: 0.85;
}

.track {
  height: 14px;
  border-radius: 7px;
  overflow: hidden;
  background: rgb(255 255 255 / 0.14);
}

.fill {
  height: 100%;
  transform-origin: left;
  transition: transform 0.6s ease-out, background-color 0.6s;
}

.less-motion .fill {
  transition: none;
}
</style>
