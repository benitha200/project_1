import { AxiosRequestConfig, AxiosResponse } from 'axios';
import Axios from 'lib/Services/config';
import Storage from 'lib/utils/helpers/Storage';
import keys from 'lib/utils/configs/keys';
import { TAny } from "../typings";

class Api {
  static handleError = (err: TAny): {
    error: string | TAny;
    data?: null;
    message?: null;
    status?: string;
  } => {
    if (!err?.response) {
      return {
        error: 'It seems that you are offline. Try to check your network cable.',
      };
    }

    const { data, status } = err.response;

    // Handle session expiration silently.
    if (status === 401) {
      // Store email before clearing storage for auto-login.
      const _userEmail = Storage.get(keys.USER_EMAIL);
      Storage.clear();

      // Don't redirect - let components handle auth state changes.
      return {
        error: null,
        data: null,
        message: null,
        status: '401'
      };
    }

    if (Array.isArray(data) && typeof data[0] === 'string') {
      return { error: data[0] };
    }

    const { error, message } = data;

    if (error && message) {
      return { error, message };
    }

    if ((message && status !== 201) || (message && status !== 200)) {
      return { error: message, status };
    }

    if (typeof error !== 'string') {
      return { error: 'Unknown error', status };
    }

    return { error, status };
  };

  static resolveResponse = (response: AxiosResponse) => {
    const { data, error, message, status } = response.data;

    return { data: data || response.data, message, error, status };
  };

  static async get(url: string, params = {}) {
    return Axios.get(url, { params })
      .then(this.resolveResponse)
      .catch(this.handleError);
  }

  static async post(
    url: string,
    data: TAny,
    config?: AxiosRequestConfig,
  ) {
    return Axios.post(url, data, config)
      .then(this.resolveResponse)
      .catch(this.handleError);
  }

  static async put(url: string, data: TAny) {
    return Axios.put(url, data)
      .then(this.resolveResponse)
      .catch(this.handleError);
  }

  static async patch(url: string, data: TAny) {
    return Axios.patch(url, data)
      .then(this.resolveResponse)
      .catch(this.handleError);
  }

  static async delete(url: string, data?: TAny) {
    return Axios.delete(url, data)
      .then(this.resolveResponse)
      .catch(this.handleError);
  }
}

export default Api;
