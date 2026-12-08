export interface Product {
  id: string;
  name: string;
  price: number;
  stock: number | null;
  imagePath: string;
  imageUrl: string;
  published: boolean;
  sortOrder: number;
}
export interface BusinessSettings {
  phone: string;
  whatsapp: string;
  instagram: string;
  tiktok: string;
  city: string;
  address: string;
  whatsappMessage: string;
}
export interface Catalog {
  products: Product[];
  settings: BusinessSettings;
  demo: boolean;
}
export type TransactionType = 'income' | 'expense';
export interface Category { id: string; name: string; type: TransactionType }
export interface PaymentMethod { id: string; name: string }
export interface Attachment { id: string; name: string; mime: string }
export interface Transaction {
  id: string;
  type: TransactionType;
  date: string;
  time: string;
  amount: number;
  categoryId: string;
  description: string;
  paymentId: string | null;
  productId: string | null;
  quantity: number | null;
  unitPrice: number | null;
  notes: string;
  attachment: Attachment | null;
}
export interface TransactionFilters {
  from?: string;
  to?: string;
  search?: string;
  categoryId?: string;
  paymentId?: string;
  page?: number;
}
export interface Totals { income: number; expense: number; net: number; count: number }
export interface Distribution { name: string; value: number }
export interface Dashboard extends Totals {
  average: number;
  change: number | null;
  days: Array<{ date: string; income: number; expense: number; balance: number }>;
  categories: Distribution[];
  methods: Distribution[];
  recent: Transaction[];
}
export interface TransactionPage {
  items: Transaction[];
  total: number;
  page: number;
  pageSize: number;
  today: Totals;
}
