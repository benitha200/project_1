import { Dropdown, MenuProps } from 'antd';

interface ReusableDropdownProps {
    items: MenuProps['items'];
    children: React.ReactNode;
    [key: string]: any;
}

const ReusableDropdown = ({ items, children, ...props }: ReusableDropdownProps) => {
    return (
        <Dropdown menu={{ items }} {...props}>
            {children}
        </Dropdown>
    );
};

export default ReusableDropdown;
