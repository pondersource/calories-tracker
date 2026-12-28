<template>
    <AppLayout
        :class="
            $ui.mobile
                ? 'pb-[calc(var(--spacing-mobile-footer-height)+var(--spacing-storage-widget-height))]'
                : 'pb-storage-widget-height'
        "
    >
        <AppHeader />
        <router-view />
        <AppFooter />
    </AppLayout>
</template>
