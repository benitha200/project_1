import type { AppProps } from 'next/app';
import { RecoilRoot } from 'recoil';
import { QueryClientProvider } from '@tanstack/react-query';
import { getQueryClient } from '../lib/queryClient';
import 'antd/dist/reset.css';
import '../global.css';
import useAuthSync from '../lib/Hooks/useAuthSync';

const AppContent = ({ Component, pageProps }: AppProps) => {
    // Keep authentication state synchronized with storage
    useAuthSync();

    return <Component {...pageProps} />;
};

const App = (props: AppProps) => {
    const queryClient = getQueryClient();

    return (
        <QueryClientProvider client={queryClient}>
            <RecoilRoot>
                <AppContent {...props} />
            </RecoilRoot>
        </QueryClientProvider>
    );
};

export default App; 