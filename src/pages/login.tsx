'use client';

import { Alert, Badge, Button, Form, FormProps, Input, Spin } from 'antd';
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { useRecoilValue, useSetRecoilState } from 'recoil';
import { useMutation } from '@tanstack/react-query';
import { HiOutlineLockClosed, HiOutlineMail } from 'react-icons/hi';
import Api from 'lib/Services';
import ENDPOINTS from 'lib/Services/endpoints';
import { ErrorsState, themeState, AuthState } from 'lib/bloc/atoms';
import Storage from 'lib/utils/helpers/Storage';
import { USER_ROLES } from 'lib/utils/helpers/constants';
import keys from 'lib/utils/configs/keys';
import paths from 'lib/routes/paths';

type FieldType = {
    email?: string;
    password?: string;
};

const LoginPage = () => {
    const theme = useRecoilValue(themeState);
    const authState = useRecoilValue(AuthState);
    const setAuthState = useSetRecoilState(AuthState);
    const [form] = Form.useForm();
    const router = useRouter();
    const setErrorState = useSetRecoilState(ErrorsState);
    const [message, setMessage] = useState('');

    const loginMutation = useMutation({
        mutationFn: async (values: FieldType) => {
            const { data, status, error } = await Api.post(ENDPOINTS.LOGIN, values);
            if (error) {
                if (status === 401 || (error as { code?: string })?.code === 'token_not_valid' || (error as { code?: string })?.code === 'user_not_found') {
                    Storage.clear();
                    throw { code: 'SESSION_EXPIRED' as const };
                }
                throw { code: 'AUTH_ERROR' as const, message: typeof error === 'string' ? error : (error as { message?: string })?.message ?? String(error) };
            }
            if (status === 400) throw { code: 'BAD_REQUEST' as const };
            if (!data) throw { code: 'AUTH_ERROR' as const, message: 'No data received' };
            return { data, previousPath: typeof router.query?.from === 'string' ? router.query.from : paths.REPORT_ANALYTICS };
        },
        onSuccess: ({ data, previousPath }) => {
            setErrorState({ data: { error: null, message: null }, isServerDown: false });
            Storage.removeAccessToken();
            Storage.removeRefreshToken();
            Storage.setAccessToken(data.token);
            Storage.setRefreshToken(data.refresh_token);
            if (data.user_id) Storage.set(keys.USER_ID, data.user_id);
            if (data.name) Storage.set(keys.USER_NAME, data.name);
            if (data.email) Storage.set(keys.USER_EMAIL, data.email);
            if (data.role) Storage.set(keys.USER_ROLE_STORAGE, USER_ROLES[data.role].value);
            setAuthState({ isAuthenticated: true, user: data, loading: false });
            router.push(previousPath);
        },
        onError: (err: { code?: string; message?: string }) => {
            if (err?.code === 'SESSION_EXPIRED') setMessage('Session expired. Please re-login.');
            else if (err?.code === 'BAD_REQUEST') setMessage('Something went wrong. Please try again.');
            else setMessage(err?.message ?? 'An error occurred.');
        },
    });
    const loading = loginMutation.isPending;

    const autoLoginEmail = router.query?.email as string;
    const isAutoLogin = router.query?.autoLogin === 'true';

    const currentEnv = process.env.NODE_ENV;
    const showEnvRibbon = ['quality', 'development', 'staging'].includes(currentEnv ?? '');
    const ribbonText =
        currentEnv === 'quality'
            ? 'quality'
            : currentEnv === 'staging'
                ? 'STAGING'
                : 'DEVELOPMENT';
    const ribbonColor =
        currentEnv === 'quality'
            ? 'orange'
            : currentEnv === 'staging'
                ? 'green'
                : 'blue';

    useEffect(() => {
        document.documentElement.classList.toggle('dark-theme', theme === 'dark');
    }, [theme]);

    // Redirect to analytics if authenticated (only after loading completes)
    useEffect(() => {
        if (!authState.loading && authState.isAuthenticated) {
            router.replace(paths.REPORT_ANALYTICS);
        }
    }, [authState.isAuthenticated, authState.loading, router]);

    // Handle auto-login when session expires
    useEffect(() => {
        if (isAutoLogin && autoLoginEmail) {
            // Pre-fill the email and show session expired message
            form.setFieldsValue({ email: autoLoginEmail });
            setMessage('Session expired. Please enter your password to reconnect.');
        }
    }, [isAutoLogin, autoLoginEmail, form]);

    const onFinish: FormProps<FieldType>['onFinish'] = (values) => {
        setMessage('');
        loginMutation.mutate(values);
    };

    // Show loading screen while checking authentication
    if (authState.loading) {
        return (
            <section className="h-screen flex flex-row items-center justify-center ant-layout">
                <div className="text-center">
                    <Spin size="large" />
                </div>
            </section>
        );
    }

    const cardContent = (
        <div className="p-4 card rounded-md border border-gray-300" style={{ width: '400px' }}>
                <p className="text-lg ant-form-text title font-bold mb-3">LOGIN</p>
                <p className="text-sm ant-form-text title font-medium text-gray-500 mb-3">
                    {isAutoLogin ? 'Reconnecting to your session...' : 'Welcome back! Please enter your details to login.'}
                </p>
                {message ? (
                    <Alert
                        message={typeof message === 'string' ? message : JSON.stringify(message)}
                        type={isAutoLogin ? "info" : "error"}
                        showIcon
                        style={{ marginBottom: '16px' }}
                    />
                ) : null}
                <Form form={form} onFinish={onFinish} autoComplete="off">
                    <Form.Item<FieldType>
                        name="email"
                        rules={[
                            {
                                type: 'email',
                                message: 'The input is not valid E-mail!',
                            },
                            {
                                required: true,
                                message: 'Please input your E-mail!',
                            },
                        ]}
                    >
                        <Input
                            prefix={<HiOutlineMail className="site-form-item-icon" />}
                            size="large"
                            placeholder="Email"
                            autoComplete="off"
                            disabled={isAutoLogin}
                        />
                    </Form.Item>
                    <Form.Item<FieldType>
                        name="password"
                        rules={[
                            {
                                required: true,
                                message: 'Please input your password!',
                            },
                        ]}
                    >
                        <Input.Password
                            prefix={<HiOutlineLockClosed className="site-form-item-icon" />}
                            size="large"
                            type="password"
                            placeholder={isAutoLogin ? "Enter your password to reconnect" : "Password"}
                            autoFocus={isAutoLogin}
                        />
                    </Form.Item>
                    <Form.Item shouldUpdate className="w-full">
                        {() => (
                            <Button
                                size="large"
                                loading={loading}
                                type="primary"
                                htmlType="submit"
                                className="w-full"
                            >
                                {isAutoLogin ? 'Reconnect' : 'Log in'}
                            </Button>
                        )}
                    </Form.Item>
                </Form>
        </div>
    );

    return (
        <section className="h-screen flex flex-row items-center justify-center ant-layout">
            {showEnvRibbon ? (
                <Badge.Ribbon text={ribbonText} color={ribbonColor} placement="end">
                    {cardContent}
                </Badge.Ribbon>
            ) : (
                cardContent
            )}
        </section>
    );
};

export default LoginPage;
