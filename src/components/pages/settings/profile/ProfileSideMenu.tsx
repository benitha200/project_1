export const ProfileSideMenu = ({ activeItem, setActiveItem }) => {
    const menuItems = ['My Profile', 'Security', 'Delete Account'];

    return (
        <div className="settings-sidemenu">
            <ul>
                {menuItems.map(item => (
                    <li
                        key={item}
                        className={`${item === activeItem ? 'active' : ''} ${item === 'Delete Account' ? 'danger' : ''}`}
                        onClick={() => setActiveItem(item)}
                    >
                        {item}
                    </li>
                ))}
            </ul>
        </div>
    );
};