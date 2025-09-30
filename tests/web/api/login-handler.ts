import axios from 'axios';
import {API} from '../../config';

export async function login(username: string, password: string) {
    const response = await axios.post(`${API.loginAdminApi}`, {
        username,
        password
    });

    const setCookieHeader = response.headers["set-cookie"];
    if (Array.isArray(setCookieHeader)) {
        const cookieString = setCookieHeader.find(c =>
            c.startsWith("YQG_UNITE_TOKEN_TEST")
        );
        if (cookieString) {
            const value = cookieString.split(";")[0].split("=")[1];
            return value; // return cookie value for later use
        }
    }
    throw new Error("YQG_UNITE_TOKEN_TEST cookie not found in login response");
}