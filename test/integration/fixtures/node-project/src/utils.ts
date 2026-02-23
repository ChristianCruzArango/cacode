// Best practice: var usage
var counter = 0;

// Magic number
export function calculateDiscount(price: number): number {
  if (price > 100) {
    return price * 0.85;
  }
  return price;
}

// Empty catch
export async function fetchData(url: string): Promise<any> {
  try {
    const response = await fetch(url);
    return response.json();
  } catch (e) {}
}

// Architecture: direct process.env access
export function getConfig() {
  return {
    port: process.env.PORT,
    host: process.env.HOST,
    dbUrl: process.env.DATABASE_URL,
  };
}

// Performance: innerHTML
export function renderHTML(content: string) {
  document.getElementById('app')!.innerHTML = content;
}

// Security: http link
const API_URL = "http://api.example.com/v1/data";
