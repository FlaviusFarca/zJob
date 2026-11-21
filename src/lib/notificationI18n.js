// src/lib/notificationI18n.js
export function localizeNotification(notification, lang = 'ro') {
  if (!notification) return { title: '', message: '' }
  const isEn = (lang || '').toLowerCase().startsWith('en')
  if (!isEn) {
    return {
      title: notification.title || '',
      message: notification.message || '',
    }
  }

  const rawTitle = notification.title || ''
  const rawMessage = notification.message || ''

  // 1. Aplicare nouă primită -> New application received
  if (rawTitle === 'Aplicare nouă primită') {
    const match = rawMessage.match(/^(.+?)\s+a aplicat la jobul\s+„(.+?)”\.?$/)
    return {
      title: 'New application received',
      message: match
        ? `${match[1]} applied to “${match[2]}”.`
        : rawMessage,
    }
  }

  // 2. Aplicare vizualizată -> Application viewed
  if (rawTitle === 'Aplicare vizualizată') {
    const match = rawMessage.match(/pentru\s+„(.+?)”\.?$/)
    return {
      title: 'Application viewed',
      message: match
        ? `The employer viewed your profile for “${match[1]}”.`
        : 'The employer viewed your profile.',
    }
  }

  // 3. Invitație la interviu -> Interview invitation
  if (rawTitle === 'Invitație la interviu') {
    const match = rawMessage.match(/la\s+„(.+?)”\.?$/)
    return {
      title: 'Interview invitation',
      message: match
        ? `You have been selected for an interview for “${match[1]}”.`
        : 'You have been selected for an interview.',
    }
  }

  // 4. Aplicare acceptată! -> Application accepted!
  if (rawTitle === 'Aplicare acceptată!') {
    const match = rawMessage.match(/pentru\s+„(.+?)”/)
    return {
      title: 'Application accepted!',
      message: match
        ? `Congratulations! Your application for “${match[1]}” was accepted.`
        : 'Congratulations! Your application was accepted.',
    }
  }

  // 5. Actualizare aplicare -> Application update
  if (rawTitle === 'Actualizare aplicare') {
    const match = rawMessage.match(/pentru\s+„(.+?)”/)
    return {
      title: 'Application update',
      message: match
        ? `Your application status for “${match[1]}” has been updated.`
        : 'Your application status has been updated.',
    }
  }

  // 5b. Mesaj nou de la candidat
  if (rawTitle === 'Mesaj nou de la candidat') {
    return { title: 'New message from candidate', message: rawMessage }
  }

  // 5c. Mesaj nou de la angajator
  if (rawTitle === 'Mesaj nou de la angajator') {
    return { title: 'New message from employer', message: rawMessage }
  }

  // 5d. Detalii interviu trimise
  if (rawTitle === 'Detalii interviu trimise') {
    return { title: 'Interview details sent', message: rawMessage }
  }

  // 6. Aplicare expirată -> Application expired
  if (rawTitle === 'Aplicare expirată') {
    const match = rawMessage.match(/pentru\s+„(.+?)”/)
    return {
      title: 'Application expired',
      message: match
        ? `Your application for “${match[1]}” expired after 30 days.`
        : 'Your application expired after 30 days.',
    }
  }

  // 7. Job nou potrivit alertei tale -> New job matching your alert
  if (rawTitle === 'Job nou potrivit alertei tale') {
    const match = rawMessage.match(/^(.+?)\s+la\s+(.+?)\.$/)
    return {
      title: 'New job matching your alert',
      message: match ? `${match[1]} at ${match[2]}.` : rawMessage,
    }
  }

  return { title: rawTitle, message: rawMessage }
}