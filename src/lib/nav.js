import { router } from 'expo-router';

// Închide un ecran deschis peste aplicație (story, căutare, notificări, „+”…).
// Dacă ecranul a fost deschis direct (link, refresh în browser) nu există „înapoi”:
// mergem pe Acasă, în loc ca butonul de închidere să nu facă nimic.
export const closeScreen = () => (router.canGoBack() ? router.back() : router.replace('/'));
