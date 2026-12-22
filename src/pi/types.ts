export type PiScope = "username" | "payments" | "wallet_address";

export interface PiUser {
  uid: string;
  username: string;
}

export interface AuthResult {
  accessToken: string;
  user: PiUser;
}

export interface PaymentData {
  amount: number;
  memo: string;
  metadata: Record<string, string>;
}

export interface PaymentDTO {
  identifier: string;
  user_uid: string;
  amount: number;
  memo: string;
  metadata: Record<string, unknown>;
  from_address: string;
  to_address: string;
  direction: "user_to_app" | "app_to_user";
  created_at: string;
  network: "Pi Network" | "Pi Testnet";
  status: {
    developer_approved: boolean;
    transaction_verified: boolean;
    developer_completed: boolean;
    cancelled: boolean;
    user_cancelled: boolean;
  };
  transaction: null | {
    txid: string;
    verified: boolean;
    _link: string;
  };
}

export interface PaymentCallbacks {
  onReadyForServerApproval: (paymentId: string) => void;
  onReadyForServerCompletion: (paymentId: string, txid: string) => void;
  onCancel: (paymentId: string) => void;
  onError: (error: Error, payment?: PaymentDTO) => void;
}

export interface PiSdk {
  init: (options: { version: string; sandbox?: boolean }) => Promise<void>;
  authenticate: (
    scopes: PiScope[],
    onIncompletePaymentFound: (payment: PaymentDTO) => void,
  ) => Promise<AuthResult>;
  createPayment: (paymentData: PaymentData, callbacks: PaymentCallbacks) => void;
  openShareDialog?: (title: string, message: string) => void;
}

declare global {
  interface Window {
    Pi?: PiSdk;
  }
}

export {};
