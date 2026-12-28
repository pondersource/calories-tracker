import i18n from '@aerogel/plugin-i18n';
import soukai from '@aerogel/plugin-soukai';
import solid from '@aerogel/plugin-solid';
import localFirst from '@aerogel/plugin-local-first';
import routing from '@aerogel/plugin-routing';
import { bootstrap } from '@aerogel/core';

import './assets/css/main.css';
import App from './App.vue';
import routes from './pages';
import settings from './components/settings';
import { formValidationRules } from './components/forms';
import { services } from './services';
import { authenticator, connectStorage, useConnectedStorage } from './storage';

bootstrap(App, {
    services,
    settings,
    formValidationRules,
    settingsFullscreenOnMobile: true,
    plugins: [
        i18n({ messages: import.meta.glob('@/lang/*.yaml') }),
        routing({ routes }),
        soukai({ models: import.meta.glob(['@/models/*', '!**/*.test.ts'], { eager: true }) }),
        solid({
            authenticators: { remotestorage: authenticator },
            defaultAuthenticator: 'remotestorage',
            onUserProfileLoaded: useConnectedStorage,
        }),
        { name: 'pondersource/storage', install: connectStorage },
        localFirst(),
    ],
});
