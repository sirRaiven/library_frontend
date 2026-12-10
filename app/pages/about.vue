<script setup lang="ts">
import LibraryInformationPage from '~/components/shared/LibraryInformationPage.vue';

definePageMeta({ layout: 'default', public: true, title: 'About' });
useSeoMeta({ title: 'About the Library System', description: 'Learn what the SNC-LIBIS is used for.' });
</script>

<template>
  <LibraryInformationPage title="About the Library System" introduction="SNC-LIBIS (Library Integrated Services and Information System) is used by St. Nicolas College of Business and Technology to manage library records and provide library services to students and faculty.">
    <section>
      <h2>Library services</h2>
      <ul>
        <li>Search the book collection and check book availability.</li>
        <li>Manage borrowing, returns, reservations and library fines.</li>
        <li>Register students, issue Library Cards and renew memberships.</li>
        <li>Record library visits through member card or institutional ID scans.</li>
        <li>Maintain physical book copies, accession numbers and barcode labels.</li>
      </ul>
    </section>
    <section>
      <h2>Who uses the system?</h2>
      <dl class="space-y-4">
        <div><dt class="font-medium text-highlighted">Students</dt><dd>View their membership status, borrowing records, reservations and library history.</dd></div>
        <div><dt class="font-medium text-highlighted">Faculty</dt><dd>Browse the collection, view borrowing records and submit book-use reports.</dd></div>
        <div><dt class="font-medium text-highlighted">Librarians</dt><dd>Manage the collection, member records, circulation and student registration.</dd></div>
        <div><dt class="font-medium text-highlighted">Administrators</dt><dd>Manage accounts, permissions, library settings and system records.</dd></div>
      </dl>
    </section>
    <section>
      <h2>Library assistance</h2>
      <p>Visit the Library Office for membership registration, card concerns, borrowing inquiries or help with your account.</p>
    </section>
  </LibraryInformationPage>
</template>
