import { redirect } from 'next/navigation'
import { Suspense } from 'react'

import { homePathFor, requireUser } from '@/lib/auth'

// La portada solo reparte: cada usuario va a su vista según el rol.
export default function Home() {
  return (
    <Suspense fallback={null}>
      <RedirectByRole />
    </Suspense>
  )
}

async function RedirectByRole() {
  const user = await requireUser()
  redirect(homePathFor(user.role))
  return null
}
