import {
    browserLayoutReader,
    createBrowserScheduler,
    keyboardLayoutPlugin,
    loadTextboxFont,
    readKeyboardLayout,
    removeSplash,
} from '@cyberdeck/stage'
import { createApp } from 'vue'
import App from './App.vue'
import './editor.css'

// The preview's settings are read with the default keys of the author's keyboard, known once its layout is.
// Pages are cut in the text box's font, so the editor opens once the browser has it.
void Promise.all([readKeyboardLayout(browserLayoutReader(), createBrowserScheduler()), loadTextboxFont()]).then(([layout]) => {
    createApp(App).use(keyboardLayoutPlugin(layout)).mount('#app')
    removeSplash(document)
})
