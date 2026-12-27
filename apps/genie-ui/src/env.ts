export const env = {
  apiUrl: (import.meta.env.VITE_API_URL as string).replace(/\/$/, ''),
  commerceUrl: (import.meta.env.VITE_COMMERCE_URL as string).replace(/\/$/, ''),
}
