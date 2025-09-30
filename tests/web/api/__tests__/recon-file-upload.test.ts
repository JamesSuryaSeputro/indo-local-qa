import nock from 'nock';
import {BASE_URLS} from '../../../config';
import {login} from '../login-handler';
import {uploadFile} from '../recon-file-upload';

jest.mock('fs', () => ({
    ...jest.requireActual('fs'),
    createReadStream: jest.fn(() => 'mock-stream'),
}));

describe('uploadFileViaApi', () => {
    const loginBaseUrl = BASE_URLS.chidoriBaseUrl;
    const baseUrl = BASE_URLS.paymentAdminBaseUrl;
    const loginEndpoint = '/admin/user/login';
    const uploadEndpoint = '/admin/reconcile';

    beforeEach(() => {
        nock.cleanAll();
    });

    it('should login and then uplaod the file using the mocked token', async () => {

        const mockToken = 'mocked.jwt.token';
        const loginScope = nock(loginBaseUrl)
            .post(loginEndpoint)
            .reply(200, {body:{ticket: mockToken}});

        const uploadScope = nock(baseUrl, {
            reqheaders: {
                authorization: `Bearer ${mockToken}`
            }
        })
            .post(uploadEndpoint)
            .   reply(200, {message: 'Mocked upload success'});

        const token = await login('testakun123@fintopia.tech', '1qaz@WSX');
        const response = await uploadFile('test.csv', 'BNI_V2', token);

        expect(token).toBe(mockToken);
        expect(response).toEqual({message: 'Mocked upload success'});
        expect(loginScope.isDone()).toBe(true);
        expect(uploadScope.isDone()).toBe(true);
    });
});