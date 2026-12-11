<!-- A padlock, drawn in the text's colour beside what a PIN protects; only seen, the words beside it say it. -->
<template>
    <svg
        class="lock-icon"
        viewBox="0 0 16 16"
        width="1em"
        height="1em"
        aria-hidden="true"
        focusable="false"
    >
        <path
            d="M5 7V5a3 3 0 0 1 6 0v2"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
        />
        <rect
            x="3"
            y="7"
            width="10"
            height="7.5"
            rx="1.5"
            fill="currentColor"
        />
    </svg>
</template>

<style scoped>
.lock-icon {
  flex: none;
  vertical-align: -0.125em;
}
</style>
