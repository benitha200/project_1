import { Button } from "antd";

export const DeleteAccountCard = () => (
    <div className="settings-card">
        <div className="settings-card-header">
            <h3>Delete Account</h3>
        </div>
        <div className="settings-card-body">
            <p className="text-sm text-gray-600 dark:text-gray-400">
                Once you delete your account, there is no going back. Please be certain.
            </p>
            <Button type="primary" danger>
                Delete your account
            </Button>
        </div>
    </div>
);