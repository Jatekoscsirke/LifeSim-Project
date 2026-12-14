import type { HollowApi } from '../../shared/api';

declare global {
  interface Window {
    hollow: HollowApi;
  }
}
