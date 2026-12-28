<template>
    <Account v-if="$solid.hasLoggedIn()" />
    <DropdownMenu
        v-else
        align="end"
        :options="[
            { label: $t('user.logIn'), click: () => openStorage() },
            { label: $td('user.settings', 'Settings'), click: () => $ui.modal(SettingsModal) },
        ]"
    >
        <Button
            size="icon"
            variant="ghost"
            :aria-label="$td('user.menu', 'Configuration')"
            :title="$td('user.menu', 'Configuration')"
        >
            <i-zondicons-cog class="size-5" />
        </Button>
    </DropdownMenu>
</template>

<script setup lang="ts">
import { SettingsModal } from '@aerogel/core';

import { openStorage } from '@/storage';
</script>
