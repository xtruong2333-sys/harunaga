<template>
  <AppLayout>
    <router-view v-slot="{ Component }">
      <transition name="page-fade" mode="out-in">
        <component :is="Component" />
      </transition>
    </router-view>
  </AppLayout>
  <ToastHost />
</template>

<script setup lang="ts">
import AppLayout from '@/layouts/AppLayout.vue';
import ToastHost from '@/components/ui/ToastHost.vue';
</script>
