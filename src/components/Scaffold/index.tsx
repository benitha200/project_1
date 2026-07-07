'use client';

import React, { Key, ReactNode, useEffect, useRef, useState } from 'react';
import { Button, Layout, Result, Tag } from "antd";
import Link from "next/link";
import { useRouter } from "next/router";
import { useRecoilValue, useSetRecoilState } from "recoil";
import { useQuery } from "@tanstack/react-query";
import { AiOutlineMenuUnfold, AiOutlineMenuFold } from "react-icons/ai";
import { PageHeader } from '@ant-design/pro-components';
import { TAny, NavType } from "lib/typings";
import {
  CollapseSider,
  ErrorsState,
  themeState,
  AuthState
} from "lib/bloc/atoms";
import TreeNavigator from '../TreeNavigator';
import TopNavbar from './TopNavbar';
import SimpleDialog from "../Dialog/SimpleDialog";
import paths from "../../lib/routes/paths";
import Api from "../../lib/Services";
import ENDPOINTS from "../../lib/Services/endpoints";
import { queryFromApi } from "../../lib/queryFetcher";
import Storage from "../../lib/utils/helpers/Storage";

const { Sider } = Layout;

interface Props {
  children: ReactNode | ReactNode[];
  sideBar?: ReactNode;
  subHeader?: ReactNode;
  hideSideBarInMedium?: boolean;
  hideSidebar?: boolean;
  onSelect?: (keys: Key[], info: TAny) => void;
  onExpand?: (keys: Key[], info: TAny) => void;
  navType?: NavType;
}

const Scaffold = ({
  children,
  sideBar = null,
  subHeader = null,
  hideSideBarInMedium = true,
  hideSidebar = false,
  onSelect = undefined,
  onExpand = undefined,
  navType = NavType.DEMAND,
}: Props) => {
  const currentEnv = process.env.NODE_ENV;
  const showEnvTag = ['quality', 'development', 'staging'].includes(currentEnv ?? '');
  const envTagText =
    currentEnv === 'quality'
      ? 'quality'
      : currentEnv === 'staging'
        ? 'Staging'
        : 'Dev';
  const envTagColor =
    currentEnv === 'quality'
      ? 'orange'
      : currentEnv === 'staging'
        ? 'green'
        : 'blue';

  const theme = useRecoilValue(themeState);
  const authState = useRecoilValue(AuthState);
  const siderRef = useRef<HTMLDivElement>(null);
  const errorsState = useRecoilValue(ErrorsState);
  const setErrorState = useSetRecoilState(ErrorsState);
  const collapsed = useRecoilValue(CollapseSider);
  const [showTreeNavigator, setShowTreeNavigator] = useState(true);
  const [siderOpen, setSiderOpen] = useState(true);
  // Always show sidebar if a custom sideBar prop is provided, otherwise respect showTreeNavigator
  const shouldShowSidebar = sideBar ? true : showTreeNavigator;
  const siderClassName =
    !siderOpen ? 'hidden' : shouldShowSidebar ? 'hidden lg:block' : 'hidden';
  const router = useRouter();
  
  const isSettingsPage = router.pathname?.startsWith('/settings');

  const { data: navigatorData } = useQuery({
    queryKey: ['navigator-settings', navType],
    queryFn: () => queryFromApi<TAny[]>(Api.get(`${ENDPOINTS.NAVIGATOR}?is_selected=true&nav_type=${navType}`)),
    enabled: !isSettingsPage && !!authState.isAuthenticated,
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark-theme', theme === 'dark');
  }, [theme]);

  // Resizable Sider state and logic
  const [siderWidth, setSiderWidth] = useState(350); // default width in px
  const isResizing = useRef(false);

  const handleMouseDown = () => {
    isResizing.current = true;
    document.body.style.cursor = 'col-resize';
    document.body.classList.add('noselect');
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (!isResizing.current) return;
    // Calculate new width based on mouse X position relative to the left edge of the Sider
    const minWidth = 250;
    const maxWidth = 600;
    const left = siderRef.current?.getBoundingClientRect().left || 0;
    const newWidth = Math.max(minWidth, Math.min(maxWidth, e.clientX - left));
    setSiderWidth(newWidth);
  };

  const handleMouseUp = () => {
    isResizing.current = false;
    document.body.style.cursor = '';
    document.body.classList.remove('noselect');
  };

  useEffect(() => {
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  const onToggleNavigator = () => {
    setSiderOpen((prev) => !prev);
  };

  const computeBranches = (nav: TAny) => {
    if (!nav) return [];
    if (nav.branches && nav.branches.length) return nav.branches;
    if (nav.attributes && nav.entity_types && nav.attributes.length === nav.entity_types.length) {
      return nav.attributes.map((attr: string, idx: number) => {
        const entity = (nav.entity_types[idx] || '').toString().toLowerCase();
        return entity && attr ? `${entity}.${attr}` : attr;
      }).filter(Boolean);
    }
    return [];
  };

  useEffect(() => {
    const data = navigatorData;
    if (data === undefined) return;

    const isEmpty = !data ||
      (typeof data === 'object' && !Array.isArray(data) && Object.keys(data).length === 0) ||
      (Array.isArray(data) && data.length === 0);

    if (!isEmpty && Array.isArray(data) && data.length > 0) {
      const navigator = data[0];
      const branches = computeBranches(navigator);
      const navigatorNavType = (navigator as TAny).nav_type || navType;
      Storage.setSelectedTreeItemId(navigator.id, navigatorNavType);
      Storage.setSelectedTreeItemBranches(branches);
      Storage.setNavType(navigatorNavType);
    } else {
      setErrorState((errors) => ({
        ...errors,
        data: { error: 'No tree selected', message: 'Please select a tree in the setting page', action: 'Go to setting' },
        isTreeSelected: true,
        isRetry: false,
      }));
    }
  }, [navigatorData, navType, setErrorState]);

  useEffect(() => {
    const hasError = !!errorsState.data?.error && !!errorsState.data?.message;
    setShowTreeNavigator(!hasError);
  }, [errorsState.data]);

  const handleCancel = () => {
    setErrorState((errors) => ({
      ...errors,
      data: { error: null, message: null, action: null },
      isServerDown: false,
      isTreeSelected: false,
      isRetry: false,
    }));
  }

  const handleRetry = () => {
    handleCancel()
    window.location.reload()
  }

  return (
    <Layout style={{ height: '100vh', overflowX: 'auto' }}>
      <PageHeader
        className="top-navbar-fixed p-0 pl-2 md:pr-4"
        backIcon={false}
        title={
          <span className='flex items-center'>
            {hideSideBarInMedium && (
              <div
                key="navigator"
                data-testid="hamburger-menu"
                className='scaffold-hamburger pr-2 flex items-center justify-center shrink-0'
                tabIndex={0}
                role="button"
                onKeyDown={() => null}
                onClick={onToggleNavigator}
                aria-label="Toggle navigation"
              >
                {siderOpen ? (
                  <AiOutlineMenuFold size="22.4px" className="block" />
                ) : (
                  <AiOutlineMenuUnfold size="22.4px" className="block" />
                )}
              </div>
            )}
            <Link href={paths.REPORT_ANALYTICS} className='cursor-pointer flex items-center title'>BARBADOS</Link>
            {showEnvTag && (
              <div className='ml-2 self-center'>
                <Tag color={envTagColor} className='mb-1'>
                {envTagText}
              </Tag>
              </div>
            )}
          </span>
        }
        extra={<TopNavbar />}
      />
      {subHeader && (
        <div className="scaffold-subheader">
          {subHeader}
        </div>
      )}
      <Layout>
        {!hideSidebar && (
          <Sider
            ref={siderRef}
            data-testid="sider"
            collapsed={collapsed}
            width={siderWidth}
            className={`${hideSideBarInMedium ? siderClassName : siderOpen ? '' : 'hidden'} navigator-panel`}
            style={{ position: 'relative', minWidth: 0, paddingTop: 42 }}
          >
            {sideBar || (<TreeNavigator onSelect={onSelect} onExpand={onExpand} navType={navType} />)}
            {/* Draggable handle for resizing */}
            <div
              className='left-nav-menu'
              style={{
                position: 'absolute',
                top: 0,
                right: 0,
                width: '16px', // slightly wider for easier grabbing
                height: '100%',
                cursor: 'col-resize',
                zIndex: 10,
                background: 'transparent',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              onMouseDown={handleMouseDown}
            >
              {/* Visual indicator for resizability */}
              <div
                style={{
                  width: '3px',
                  height: '30px',
                  borderRadius: '9999px',
                  background: '#6B7280', // Tailwind's gray-500
                  opacity: 0.7,
                }}
              />
            </div>
          </Sider>
        )}

        <Layout>
          <div className="main-content overflow-y-auto w-full">
            {(!errorsState.isServerDown && !errorsState.isRetry && (!errorsState.data?.error || errorsState.isTreeSelected) && (!errorsState.data?.message || errorsState.isTreeSelected) && children) || null}

            {(errorsState.isServerDown && (
              <SimpleDialog
                visible
                width={300}
                onCancel={handleCancel}>
                  <Result
                    status="error"
                    title={errorsState?.data?.error || 'An error occurred'}
                    className="border-1 border-red-500 p-3 rounded-md"
                    subTitle={
                      <div>
                        {/* <h3>{errorsState?.data?.message}</h3> */}
                        <p>{errorsState?.data?.message}</p>
                      </div>
                    }
                    extra={
                      <Button type="primary" onClick={handleRetry} className='rounded-md'>
                        {errorsState.data?.action || 'Please refresh the page'}
                      </Button>
                    }
                  />
              </SimpleDialog>
            )) || null}

            {(errorsState.isRetry && (
              <SimpleDialog
                visible
                width={300}
                onCancel={handleCancel}>
                <Result
                  status="warning"
                  title={errorsState?.data?.error}
                   className="border-1 border-red-500 p-3 rounded-md"
                  subTitle={
                    <div>
                      <h4>{errorsState?.data?.message}</h4>
                      <p>Please retry after contacted the admin</p>
                    </div>
                  }
                  extra={
                    <Button type="primary" onClick={() => router.replace(paths.HOME)} className='rounded-md'>
                      {errorsState.data?.action}
                    </Button>
                  }
                />
              </SimpleDialog>
            )) || null}

          </div>
        </Layout>
      </Layout>
    </Layout>
  );
};

export default Scaffold;
