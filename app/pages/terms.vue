<script setup lang="ts">
import LibraryInformationPage from '~/components/shared/LibraryInformationPage.vue';

definePageMeta({ layout: 'default', public: true, title: 'Terms of Use' });
useSeoMeta({ title: 'Terms of Use', description: 'Guidelines for using the SNCBT Library Management System.' });
</script>

<template>
  <LibraryInformationPage title="Terms of Use" introduction="These guidelines explain how to use the SNCBT Library Management System and its library services.">
    <section>
      <h2>1. Registration and access</h2>
      <p>Provide accurate information that matches your school records. Student self-registration is reviewed by a librarian before portal access is granted. Student membership is linked to an academic term and may require renewal.</p>
    </section>
    <section>
      <h2>2. Your account</h2>
      <ul>
        <li>Use your own account and keep your password private.</li>
        <li>Do not use another person's account or Library Card.</li>
        <li>Contact the Library Office if you cannot sign in, lose your card or notice activity you do not recognize.</li>
      </ul>
    </section>
    <section>
      <h2>3. Borrowing and reservations</h2>
      <p>Borrowing eligibility, loan periods, reservation limits and fines are determined by the applicable library rules and settings. Check your due dates and return borrowed materials to the Library. Ask library staff about damaged or lost books and any disputed charges.</p>
    </section>
    <section>
      <h2>4. Responsible use</h2>
      <p>Use the system for legitimate library activities. Do not submit false information, attempt to access another person's records, bypass access restrictions or interfere with system operations. Staff should access and export member records only for authorized library duties.</p>
    </section>
    <section>
      <h2>5. Corrections and assistance</h2>
      <p>If your membership, borrowing history or other library information appears incorrect, contact the Library Office for verification. For information about personal data, read the <NuxtLink to="/privacy">Privacy Notice</NuxtLink>.</p>
    </section>
  </LibraryInformationPage>
</template>
