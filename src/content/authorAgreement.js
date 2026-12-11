import { AGREEMENT_VERSION } from '../constants.js';

// TEMPLATE. Have a Nigerian lawyer review and adapt this before you open submissions to the public.
// When you change the wording, change AGREEMENT_VERSION in constants.js so each submission records which version was accepted.
export const AUTHOR_AGREEMENT = {
  version: AGREEMENT_VERSION,
  title: 'Nao Books Author Agreement',
  text: [
    '1. You own this work, or you have the right to publish it. It is not copied from anyone else.',
    '2. You keep your copyright. You give Nao Books a non-exclusive, free, worldwide licence to host and display the work, and let readers read it in the app, for as long as it is published.',
    '3. You can unpublish your book at any time. Unpublishing removes it from the app.',
    '4. Your book must not contain plagiarised text, hate content, content that sexualises children, or illegal material. Adult content must carry the correct age rating.',
    '5. Nao Books reviews every submission and may reject a book or remove it later, for example after a valid copyright complaint. Approval is not guaranteed.',
    '6. This version of Nao Books does not pay writers. If payments are added, they will come with separate terms that you can accept or decline.',
  ].join('\n'),
};
