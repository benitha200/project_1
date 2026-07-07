import { useState } from "react";
import { ProfileSideMenu } from "./ProfileSideMenu";
import { DeleteAccountCard } from "./DeleteAccountCard";
import { MyProfileCard } from "./MyProfileCard";
import { SecurityCard } from "./MySecurityCard";
import { PersonalInfoCard } from "./PersonalInfoCard";

export const ProfilePageContent = ({ user, onUserUpdate, uploadProps, uploading, previewImage }) => {
    const [activeItem, setActiveItem] = useState('My Profile');

    return (
        <div className="w-full account-settings-container">
            <ProfileSideMenu activeItem={activeItem} setActiveItem={setActiveItem} />
            <div className="account-settings-content">
                {activeItem === 'My Profile' && (
                    <>
                        <MyProfileCard user={user} uploadProps={uploadProps} uploading={uploading} previewImage={previewImage} />
                        <PersonalInfoCard user={user} onUserUpdate={onUserUpdate} />
                    </>
                )}
                {activeItem === 'Security' && (
                    <SecurityCard user={user} onUserUpdate={onUserUpdate} />
                )}
                {activeItem === 'Delete Account' && (
                    <DeleteAccountCard />
                )}
                {/* Other sections can be added here based on activeItem */}
            </div>
        </div>
    );
};