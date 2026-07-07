import React, { useEffect } from "react";
import { useRecoilState } from "recoil";
import { useQuery } from "@tanstack/react-query";
import { Button } from "antd";
import { useRouter } from "next/router";
import { HiArrowLeft } from "react-icons/hi";
import SettingSideMenu from "components/SideMenus/SettingSideMenu";
import Scaffold from "components/Scaffold";
import { NotificationState } from "lib/bloc/atoms";
import Api from "lib/Services";
import ENDPOINTS from "lib/Services/endpoints";
import { queryFromApi } from "lib/queryFetcher";
import { INotification } from "lib/typings";
import NotificationTable from "components/NotificationTable";
import paths from "lib/routes/paths";

const Notification = () => {
  const router = useRouter();
  const [, setNotificationState] = useRecoilState(NotificationState);

  const { data, isLoading: loading } = useQuery({
    queryKey: ['upload-history', 1],
    queryFn: () => queryFromApi<{ items?: number; results?: unknown[] }>(
      Api.get(`${ENDPOINTS.UPLOAD_HISTORY}?offset=8&page=1`)
    ),
  });

  useEffect(() => {
    if (data) {
      setNotificationState((s) => ({
        ...s,
        items: data.items ?? 0,
        data: (data.results ?? []) as INotification[],
      }));
    }
  }, [data, setNotificationState]);

  const onBackPress = () => {
    router.push(paths.SETTINGS);
  }

  return (
    <Scaffold sideBar={<SettingSideMenu />}>
      <div className="w-full flex flex-col items-center justify-center px-5 xs:px-3">
        <div className="w-full flex items-center justify-between mb-4 px-4 sm:px-0 pt-6">
          <Button type='default' className='flex align-center text-primary' shape='round' onClick={onBackPress}>
            <HiArrowLeft width={32} height={32} className='mr-2' />
            Back
          </Button>
        </div>
        <div className="w-full flex flex-col items-center justify-center px-10 md:px-5 xs:px-3">
          <div className="w-full flex flex-row justify-between items-center mb-2">
            <h1 className="text-lg font-bold letter-28 title">Notifications list</h1>
          </div>
          <NotificationTable loading={loading} data={(data?.results ?? []) as INotification[]} />
        </div>
      </div>
    </Scaffold>
  )
}

export default Notification;