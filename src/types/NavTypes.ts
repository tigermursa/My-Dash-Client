export interface NavItem {
  id: string;
  name: string;
  icon: string;
  href: string;
  group: string;
  isShow: boolean;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  total: number;
  data: T;
}

export interface ApiOptions extends RequestInit {
  // Extend RequestInit to inherit all fetch options like headers, body, method, etc.
  headers?: Record<string, string>;
  body?: string;
}
