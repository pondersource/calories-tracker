import { debounce } from '@noeldemartin/utils';
import { App, Events } from '@aerogel/core';
import { AuthenticationCancelledError, Authenticator, Solid } from '@aerogel/plugin-solid';
import { Cloud } from '@aerogel/plugin-local-first';
import { trackModelsCollection } from '@aerogel/plugin-soukai';
import type { AuthSession } from '@aerogel/plugin-solid';

import { mergeProfiles } from './profiles';
import type { StorageConnection, UserProfile } from './types';

const { PonderSourceModules, RemoteStorage, Widget } = globalThis as unknown as {
    RemoteStorage: unknown;
    Widget: unknown;
    PonderSourceModules: {
        dataModule(name: string, classes: string[]): unknown;
        connectApp(module: unknown, options: object): StorageConnection;
    };
};

/** On a Solid Pod the app edits its original documents, other storages keep the same RDF in this module. */
export const storage = PonderSourceModules.connectApp(
    PonderSourceModules.dataModule('calories-tracker', [
        'https://schema.org/ConsumeAction',
        'https://schema.org/Substance',
        'https://schema.org/MenuItem',
    ]),
    {
        RemoteStorage,
        Widget,
        nativeSolid: true,
        widgetOptions: { skipInitial: false, leaveOpen: false },
        // Public ids of the Ponder Source apps, no secrets.
        apiKeys: {
            googledrive: '682507954614-erhifm4fj4dt7ft6duto0smcp54fmi6i.apps.googleusercontent.com',
            dropbox: 'gaezgoax9khjilj',
            onedrive: '580dcb92-f05e-4ec9-ac33-48f005b8bd01',
        },
    },
);

/** Open after the current click, because the widget closes when you click outside of it. */
export function openStorage(): void {
    setTimeout(() => storage.open(), 0);
}

/** Keep to the Pod that was chosen in the widget, a profile can list more. */
export function useConnectedStorage(user: UserProfile): void {
    user.storageUrls = [storage.api.root];
}

export class RemoteStorageAuthenticator extends Authenticator {

    public async login(loginUrl: string, profile?: UserProfile | null): Promise<AuthSession> {
        const user = await storage.restore();

        if (user) {
            return this.activate(user, profile);
        }

        if (!App.isMounted()) {
            throw new AuthenticationCancelledError();
        }

        if (loginUrl.startsWith(storage.api.root)) {
            openStorage();

            throw new AuthenticationCancelledError();
        }

        storage.rs.setBackend('solid');
        storage.rs.solid.setAuthURL(loginUrl);

        await storage.rs.solid.connect();

        // The browser is on its way to the login page.
        return new Promise(() => undefined);
    }

    public async logout(): Promise<void> {
        storage.disconnect();

        await this.endSession();
    }

    protected async restoreSession(): Promise<void> {
        // Solid.reconnect() and connectStorage() log in when the widget has restored the connection.
    }

    private async activate(connected: UserProfile, known?: UserProfile | null): Promise<AuthSession> {
        const user = mergeProfiles(connected, known);
        const staleProfiles = Solid.staleProfiles.filter((webId) => webId !== user.webId);

        // The connection only knows the WebID of a Pod. Aerogel reads the rest of a stale profile, such
        // as its type indexes, before anything syncs. Offline we use the profile of the last time.
        if (storage.api.nativeSolidDocuments && navigator.onLine) {
            staleProfiles.push(user.webId);
        }

        Solid.setState({ staleProfiles });

        // Without no-store, a browser can keep an old listing of a Pod container for days.
        await this.initAuthenticatedFetch((input: RequestInfo, init?: RequestInit) =>
            storage.fetch(input, { cache: 'no-store', ...init }));

        return this.startSession({ user, loginUrl: user.webId });
    }

}

export const authenticator = new RemoteStorageAuthenticator();

/** Follow the widget. Runs before the app is mounted, so that it starts with a connection from a login page. */
export async function connectStorage(): Promise<void> {
    let changes = Promise.resolve();
    const changeUser = (user: UserProfile | null) => (changes = changes.then(() => updateUser(user)).catch(showError));

    storage.onUser(changeUser);
    syncRemoteChanges();
    rememberCollections();
    syncMissedChanges();

    await changeUser(await storage.restore().catch(() => null));
}

/** The app reads other storages than Pods from a copy in this browser. Read it again after changes elsewhere. */
function syncRemoteChanges(): void {
    const module = storage.api.adapter ?? storage.api;
    const sync = debounce(() => Cloud.syncIfOnline(), 1000);

    // A conflict is a document that was changed in both places. The copy now has the version of the storage,
    // and a sync merges it with the changes made here, which the app still has.
    module.onChange?.(({ origin }) => ['remote', 'conflict'].includes(origin) && sync());
}

/**
 * The local first plugin forgets where it moved the data made before connecting. After a reload
 * it would find those documents in the storage, and save them as second copies.
 */
function rememberCollections(): void {
    Events.on('cloud:ready', async () => {
        for (const { modelClass } of Cloud.registeredModels) {
            const { modelName } = modelClass;
            const collections = new Set(Cloud.modelCollections[modelName]);

            collections.add(Cloud.requireRemoteCollection(modelClass));

            Cloud.setState('modelCollections', { ...Cloud.modelCollections, [modelName]: [...collections] });

            await Promise.all([...collections].map((collection) => trackModelsCollection(modelClass, collection)));
        }
    });
}

/**
 * The local first plugin doesn't push what changes while it synchronizes, such as a second meal logged
 * right after the first. Synchronize once more for those, but don't insist on what can't be saved.
 */
function syncMissedChanges(): void {
    let previous = '';

    Events.on('cloud:sync-completed', () => {
        const missed = JSON.stringify(Cloud.localModelUpdates);

        if (Cloud.dirty && !Cloud.syncError && missed !== previous) {
            Cloud.syncIfOnline();
        }

        previous = missed;
    });
}

async function updateUser(user: UserProfile | null): Promise<void> {
    if (!user) {
        Solid.isLoggedIn() && (await Solid.logout(true));

        return;
    }

    // Someone who turned off "Reconnect on startup" reconnects from the account window.
    if (Solid.isLoggedIn() || (Solid.wasLoggedIn() && !Solid.autoReconnect)) {
        return;
    }

    Solid.setState({ profiles: { [user.webId]: user, ...Solid.profiles } });

    await Solid.login(user.webId, { authenticator: 'remotestorage', loading: false });

    // At startup the local first plugin does the rest, but a Solid login can take longer than that.
    if (App.isMounted() && Solid.isLoggedIn() && !Cloud.setupOngoing) {
        await (Cloud.ready ? Cloud.sync() : Cloud.setup());
    }
}

function showError(error: unknown): void {
    const alert = document.createElement('p');
    const message = error instanceof Error ? error.message : String(error);

    alert.setAttribute('role', 'alert');
    alert.textContent = `Storage could not be opened: ${message}`;

    document.getElementById('storage-widget')?.append(alert);
}

declare module '@aerogel/plugin-solid' {
    interface Authenticators {
        remotestorage: RemoteStorageAuthenticator;
    }
}
