import { HiCheckCircle } from "react-icons/hi";
import { Tabs } from "antd";
import { FaChartLine, FaRegBuilding } from "react-icons/fa6";
import React, { memo, useCallback, useState, useEffect } from "react";
import { NavType } from "lib/typings";

const SettingsMenuComponent = ({ activedId, setActivedId, selectedId, navigators, getSelectedIdForNavType }) => {
    // Filter navigators by type
    const demandNavigators = navigators.filter(nav => nav.nav_type === NavType.DEMAND || !nav.nav_type);
    const supplyNavigators = navigators.filter(nav => nav.nav_type === NavType.SUPPLY);
    
    const [activeTab, setActiveTab] = useState<string>(() => {
        if (!activedId) return 'demand';
        const activeNav = navigators.find(nav => nav.id === activedId);
        return activeNav?.nav_type === NavType.SUPPLY ? 'supply' : 'demand';
    });
    
    // Update active tab when activedId changes to match the navigator's type
    useEffect(() => {
        if (activedId) {
            const activeNav = navigators.find(nav => nav.id === activedId);
            if (activeNav) {
                const navType = activeNav.nav_type || NavType.DEMAND;
                const newTab = navType === NavType.SUPPLY ? 'supply' : 'demand';
                setActiveTab(prevTab => {
                    // Only update if the navigator type actually requires a different tab
                    if (prevTab !== newTab) {
                        return newTab;
                    }
                    return prevTab;
                });
            }
        }
    }, [activedId, navigators]);

    const renderNavigatorList = (navs) => (
        <ul>
            {navs.map(nav => {
                // Check if this navigator is selected based on its nav_type
                const navType = nav.nav_type || NavType.DEMAND;
                const typeSelectedId = getSelectedIdForNavType ? getSelectedIdForNavType(navType) : selectedId;
                const isSelected = typeSelectedId === nav.id;
                
                return (
                    <li
                        key={nav.id}
                        className={`${activedId === nav.id ? 'active' : ''}`}
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (activedId !== nav.id) {
                                setActivedId(nav.id);
                            }
                        }}
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                    >
                        <span>{nav.name}</span>
                        {isSelected ? (
                            <HiCheckCircle size={18} style={{ color: '#1890ff' }} />
                        ) : null}
                    </li>
                );
            })}
        </ul>
    );

    const tabItems = [
        {
            key: 'demand',
            label: 'Demand',
            icon: <FaRegBuilding />,
            children: renderNavigatorList(demandNavigators),
        },
        {
            key: 'supply',
            label: 'Supply',
            icon: <FaChartLine />,
            children: renderNavigatorList(supplyNavigators),
        },
    ];

    const handleTabChange = useCallback(
        (key: string) => {
            setActiveTab(key);
            if (key === 'demand') {
                const first = demandNavigators[0];
                setActivedId(first ? first.id : null);
            } else if (key === 'supply') {
                const first = supplyNavigators[0];
                setActivedId(first ? first.id : null);
            }
        },
        [demandNavigators, supplyNavigators, setActivedId]
    );

    return (
        <div className="settings-sidemenu border border-gray-200">
            <Tabs 
                items={tabItems} 
                size="small" 
                className="p-2"
                activeKey={activeTab}
                onChange={handleTabChange}
                style={{ 
                    minHeight: 'fit-content'
                }}
            />
        </div>
    );
};

export const SettingsMenu = memo(SettingsMenuComponent, (prevProps, nextProps) => {
    // Only re-render if important props changed
    const navigatorsEqual = prevProps.navigators.length === nextProps.navigators.length &&
        prevProps.navigators.every((nav, idx) => nav.id === nextProps.navigators[idx]?.id);
    
    return (
        prevProps.activedId === nextProps.activedId &&
        prevProps.selectedId === nextProps.selectedId &&
        navigatorsEqual
    );
});
