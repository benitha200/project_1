import React from "react";
import { Skeleton, Space, Spin } from "antd";

// Adjust the count to match the number of items you want to show as loading
const ITEM_COUNT = 5;

const SidebarShimmer = () => (
    <div style={{ width: 200, paddingTop: 8 }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 16 }}>
            <Spin size="small" />
            <span style={{ marginTop: 8, fontSize: 12, color: '#8c8c8c' }}>Loading navigator...</span>
        </div>
        {/* Optional list shimmer to hint at structure while loading */}
        <div>
            {Array.from({ length: ITEM_COUNT }).map((_, idx) => (
                <Space key={idx} align="center" style={{ marginBottom: 8 }}>
                    <Skeleton.Avatar active size="small" shape="square" />
                    <Skeleton.Input active size="small" style={{ width: 150, height: 16 }} />
                </Space>
            ))}
        </div>
    </div>
);

// New: Sidebar + Form shimmer with card sections
export const SidebarAndFormShimmer = () => (
    <div className="w-full flex flex-col items-center justify-center px-10 md:px-5 xs:px-3">
        {/* Top row: Title and button shimmer */}
        <div className="flex justify-between items-center w-full mb-4">
            <Skeleton.Input active size="default" style={{ width: 220, height: 32, borderRadius: 8 }} />
            <Skeleton.Button active size="large" style={{ width: 140, height: 40, borderRadius: 8 }} />
        </div>
        {/* Main content: sidebar + form cards */}
        <div className="account-settings-container w-full" style={{ display: 'flex', gap: 24, minHeight: 400 }}>
            {/* Left: Sidebar shimmer */}
            <div style={{ background: '#fff', borderRadius: 12, padding: 24, boxShadow: '0 1px 4px rgba(0,0,0,0.03)', marginBottom: 16 }}>
                <SidebarShimmer />
            </div>
            {/* Right: Form cards shimmer */}
            <div className="account-settings-content" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 24 }}>
                <div style={{ background: '#fff', borderRadius: 12, padding: 24, boxShadow: '0 1px 4px rgba(0,0,0,0.03)', marginBottom: 16 }}>
                    {/* <Skeleton.Input active size="default" style={{ width: 180, height: 28, borderRadius: 6, marginBottom: 16 }} /> */}
                    <Skeleton active paragraph={{ rows: 9 }} />
                </div>
            </div>
        </div>
    </div>
);

// New: Sidebar + Form shimmer with card sections
export const FormShimmer = () => (
    <div className="w-full flex flex-col items-center justify-center">
        <div className="w-full" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 24 }}>
            <div style={{ background: '#fff', borderRadius: 12, padding: 24, boxShadow: '0 1px 4px rgba(0,0,0,0.03)', marginBottom: 16 }}>
                {/* <Skeleton.Input active size="default" style={{ width: 180, height: 28, borderRadius: 6, marginBottom: 16 }} /> */}
                <Skeleton active paragraph={{ rows: 3 }} />
            </div>
        </div>
    </div>
);

export default SidebarShimmer;