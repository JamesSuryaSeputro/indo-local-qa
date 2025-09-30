// helper/upload.api.ts
import axios from 'axios';
import FormData from 'form-data';
import { API } from '../../config';
import fs from 'fs';
import path from 'path';

export async function uploadFile(fileName: string, paymentProvider: string, token: string) {
    const form = new FormData();
    const filePath = path.resolve(process.cwd(), 'tests/fixtures', fileName);

    console.log("FILEPATH: ", filePath);

    form.append('file', fs.createReadStream(filePath), {
        filename: fileName,
        contentType: 'text/csv',
    });

    form.append('fileName', fileName);
    form.append('paymentProvider', paymentProvider);

    const response = await axios.post(`${API.paymentAdminReconcileApi}`, form, {
        headers: {
            ...form.getHeaders(),
            Authorization: `Bearer ${token}`
        },
    });

    return response.data;
}