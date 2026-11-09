import JSZip from 'jszip';
import QRCode from 'qrcode';
import type { GuestRecord } from '../types/wedding.ts';

/**
 * Generates a high-resolution QR Code PNG Data URL encoding the guest's personalized invitation URL.
 * STRICT REQUIREMENT: Does NOT print the guest's name as a label inside or beside the QR graphic.
 */
export async function generateGuestQrDataUrl(personalizedUrl: string): Promise<string> {
  return QRCode.toDataURL(personalizedUrl, {
    width: 600,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#2A2118', // Deep royal charcoal-brown
      light: '#FFFDF9', // Warm ivory background
    },
  });
}

/**
 * Downloads a single guest's QR code PNG file.
 */
export async function downloadSingleGuestQr(guest: GuestRecord, baseUrl: string): Promise<void> {
  const fullUrl = `${baseUrl.replace(/\/$/, '')}/invitation/${guest.slug}`;
  const dataUrl = await generateGuestQrDataUrl(fullUrl);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `qr-${guest.slug || guest.guestId}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Generates and downloads a ZIP archive containing individual QR PNG files for all provided guests.
 * Each PNG contains strictly the QR graphic without guest name text inside or beside the graphic.
 */
export async function downloadBulkGuestQrZip(
  guests: GuestRecord[],
  baseUrl: string
): Promise<void> {
  const zip = new JSZip();
  const folder = zip.folder('kheng-sila-sueng-phanet-guest-qrs');

  for (const guest of guests) {
    const fullUrl = `${baseUrl.replace(/\/$/, '')}/invitation/${guest.slug}`;
    const dataUrl = await generateGuestQrDataUrl(fullUrl);
    const base64Data = dataUrl.replace(/^data:image\/png;base64,/, '');
    const fileName = `qr-${guest.slug || guest.guestId}.png`;
    folder?.file(fileName, base64Data, { base64: true });
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `kheng-sila-sueng-phanet-qr-codes-${guests.length}.zip`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Builds social sharing URLs for Telegram, Messenger / Facebook, and WhatsApp.
 */
export function getGuestShareLinks(
  guest: GuestRecord,
  baseUrl: string,
  groomNameKm = 'ខេង សីលា',
  brideNameKm = 'សុឹង ផាណេត'
) {
  const personalizedUrl = `${baseUrl.replace(/\/$/, '')}/invitation/${guest.slug}`;
  const guestDisplay = guest.khmerName || guest.englishName;
  const inviteText = `សូមគោរពអញ្ជើញ ${guestDisplay} ចូលរួមក្នុងពិធីមង្គលអាពាហ៍ពិពាហ៍របស់ ${groomNameKm} និង ${brideNameKm} នៅថ្ងៃសុក្រ ទី០៤ ខែធ្នូ ឆ្នាំ២០២៦ វេលាម៉ោង ៥:០០ ល្ងាច។\nសូមចុចលីងខាងក្រោមដើម្បីបើកលិខិតអញ្ជើញ៖\n${personalizedUrl}`;

  return {
    personalizedUrl,
    inviteText,
    telegramUrl: `https://t.me/share/url?url=${encodeURIComponent(personalizedUrl)}&text=${encodeURIComponent(
      `សូមគោរពអញ្ជើញ ${guestDisplay} — ពិធីមង្គលអាពាហ៍ពិពាហ៍ ${groomNameKm} & ${brideNameKm}`
    )}`,
    whatsappUrl: `https://wa.me/?text=${encodeURIComponent(inviteText)}`,
    messengerUrl: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(personalizedUrl)}`,
  };
}
