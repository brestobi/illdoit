import React from 'react'
import { Link } from 'react-router-dom'
import LegalLayout from './LegalLayout'

export default function DeleteAccount() {
  return (
    <LegalLayout title="Delete your IllDOIT account" lastUpdated="December 2026">
      <p>You can request deletion of your account and associated personal data without signing in or reinstalling the app.</p>
      <ol className="list-decimal space-y-3 pl-6">
        <li>Use the email address linked to your IllDOIT account to write to <strong>support@illdoit.space</strong>.</li>
        <li>Use the subject “Delete my IllDOIT account” and ask us to delete your account and associated data. Send the email to start the request.</li>
        <li>If you no longer have that email address, contact support for help verifying ownership. Keep passwords, login codes, ID documents and bank details out of the email.</li>
      </ol>
      <a className="inline-block rounded-full bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700"
        href="mailto:support@illdoit.space?subject=Delete%20my%20IllDOIT%20account&body=Please%20delete%20my%20IllDOIT%20account%20and%20its%20associated%20personal%20data.">
        Open deletion request in email
      </a>
      <h2 className="text-xl font-bold text-slate-900">What happens to my data?</h2>
      <p>Support checks account ownership before processing a request. Deletion covers your sign-in account, profile, uploaded files, listings and associated personal data. You lose access to the account once it is deleted.</p>
      <p>We may need to retain limited transaction, dispute or fraud prevention records for as long as necessary to resolve outstanding matters or meet legal obligations. You can ask support which records apply to your account and for how long.</p>
      <Link className="text-blue-700 underline" to="/privacy">Read the IllDOIT privacy policy</Link>
    </LegalLayout>
  )
}
