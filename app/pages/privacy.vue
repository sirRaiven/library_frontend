<script setup lang="ts">
import LibraryInformationPage from '~/components/shared/LibraryInformationPage.vue';

definePageMeta({ layout: 'default', public: true, title: 'Privacy Notice' });
useSeoMeta({ title: 'Privacy Notice', description: 'Information collected and used by the SNCBT Library Management System.' });
</script>

<template>
  <LibraryInformationPage title="Privacy Notice" introduction="This notice describes the personal information handled by the SNCBT Library Management System and why it is needed for library services.">
    <section>
      <h2>1. Information handled by the system</h2>
      <ul>
        <li><strong>Member details:</strong> name, school or employee number, sex, academic program, year and section or department, contact details, address, and other profile information provided during registration.</li>
        <li><strong>Registration and membership:</strong> enrollment verification, academic term, membership status, application details and Library Card photo, number and barcode.</li>
        <li><strong>Library activity:</strong> borrowing, returns, reservations, fines, payment-verification references and recorded library visits.</li>
        <li><strong>Account and access records:</strong> username, account credentials, sign-in and session information, device and browser details, IP address, and account activity.</li>
      </ul>
      <p class="mt-3">Information is provided by members, entered or verified by authorized staff, and recorded by the system when library services and accounts are used.</p>
    </section>
    <section>
      <h2>2. Why this information is used</h2>
      <ul>
        <li>Verify identity, review registration requests and manage portal access.</li>
        <li>Prepare digital and printed Library Cards and administer memberships.</li>
        <li>Record and manage library transactions, visits and member inquiries.</li>
        <li>Maintain library reports, account security and records of administrative activity.</li>
      </ul>
    </section>
    <section>
      <h2>3. Access to information</h2>
      <p>The system uses account roles and access checks to distinguish member access from library and administrative functions. Authorized staff can review records and export reports for library operations. Members should keep their account credentials private and sign out on shared computers.</p>
    </section>
    <section>
      <h2>4. Browser storage</h2>
      <p>The system uses cookies and browser storage to support sign-in, device and session recognition, and certain temporary preferences or workflows.</p>
    </section>
    <section>
      <h2>5. Your privacy rights</h2>
      <p>Republic Act No. 10173, the Data Privacy Act of 2012, provides rights concerning personal data. These include being informed, accessing and correcting information, objecting to processing, requesting erasure or blocking where applicable, data portability, and filing a complaint or seeking damages as provided by law.</p>
      <p>For further information, see the <a href="https://privacy.gov.ph/data-subject-rights/" target="_blank" rel="noopener noreferrer">National Privacy Commission's guide to data subject rights (opens in a new tab)</a>.</p>
    </section>
    <section>
      <h2>6. Privacy inquiries</h2>
      <p>Visit the SNCBT Library Office for assistance with correcting library records or to request referral to the school's data protection officer. You may also ask about the applicable retention period, lawful basis for processing, or recipients of your information.</p>
    </section>
  </LibraryInformationPage>
</template>
