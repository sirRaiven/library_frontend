<template>
  <UApp>
    <NuxtLoadingIndicator
      color="var(--ui-primary)"
      error-color="#b91c1c"
      :height="3"
      :throttle="160"
      :duration="1800"
    />
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>