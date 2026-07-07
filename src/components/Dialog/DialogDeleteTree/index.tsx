import { Button, message } from "antd";
import { useMutation } from "@tanstack/react-query";
import SimpleDialog from "components/Dialog/SimpleDialog";
import Api from "../../../lib/Services";
import ENDPOINTS from "../../../lib/Services/endpoints";
import { USER_ROLES } from "../../../lib/utils/helpers/constants";
import RestrictedTo from "../../RestrictedTo";

type Props = {
  visible: boolean
  id?: number
  name?: string
  setVisible: (v: boolean) => void
  onDeleteSuccess?: () => void
}

const showError = (error: Record<string, string[]>) => {
  if (error && Object.keys(error).length && Object.getPrototypeOf(error) === Object.prototype) {
    Object.keys(error).forEach((k) => message.error(error[k][0]));
    return true;
  }
  return false;
};

const DialogDeleteTree = ({ visible, id, name, setVisible, onDeleteSuccess }: Props) => {
  const deleteMutation = useMutation({
    mutationFn: async (navigatorId: number) => {
      const res = await Api.delete(`${ENDPOINTS.NAVIGATOR}/${navigatorId}`);
      if (res.error) throw { error: res.error };
      return navigatorId;
    },
    onSuccess: () => {
      message.success('Navigator deleted Successfully');
      setVisible(false);
      onDeleteSuccess?.();
    },
    onError: (err: { error?: Record<string, string[]> }) => {
      if (err?.error && showError(err.error)) return;
      message.error('Failed to delete navigator. Please try again');
    },
  });
  const performing = deleteMutation.isPending;

  const onClose = () => setVisible(false);
  const onDeleteTree = () => { if (id != null) deleteMutation.mutate(id); };

  return (
    <SimpleDialog width={400} visible={visible} onCancel={() => onClose()}>
      <h3 className='font-bold'>Delete navigator</h3>

      <div className="flex-col items-start">
        <span>You are going to delete the <span className="font-bold text-primary">{name}</span> Navigator</span>
        <span>Please note that, this action is <span className="font-bold text-primary">irreversible</span>.</span>
        <h3 className="mt-3">Those data will be deleted:</h3>
        <span className="font-bold text-primary">1. Navigator data</span>
        <span className="font-bold text-primary">2. Actuals</span>
        <span className="font-bold text-primary">3. Forecast</span>
      </div>

      <div className="flex items-center justify-between gap-2 mt-5">
        <Button
          type="dashed"
          disabled={performing}
          onClick={() => onClose()}
          className="rounded-md w-full btn-height px-3"
        >
          Cancel
        </Button>
        <RestrictedTo to={[USER_ROLES.Planner.value, USER_ROLES.Sales.value]}>
          <Button
            htmlType="submit"
            type="primary"
            disabled={performing}
            loading={performing}
            onClick={() => onDeleteTree()}
            className="rounded-md w-full btn-height px-3 ml-3"
          >
            Confirm
          </Button>
        </RestrictedTo>
      </div>
    </SimpleDialog>
  );
};

export default DialogDeleteTree;
