import React, {
  createContext,
  CSSProperties,
  ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Input, Form, message } from "antd";
import type { InputRef } from 'antd';
import { FormInstance, Rule } from 'antd/lib/form';
import { TAny } from 'lib/typings';

const EditableContext = createContext<FormInstance<TAny> | null>(null);

interface Item {
  key: string;
  name: string;
  age: string;
  address: string;
}

export const EditableRow = ({ className, style, ...props }) => {
  const [form] = Form.useForm();
  return (
    <Form form={form} component={false}>
      <EditableContext.Provider value={form}>
        <tr className={className} style={style} {...props} />
      </EditableContext.Provider>
    </Form>
  );
};

interface EditableCellProps {
  title: ReactNode;
  editable: boolean;
  children: ReactNode;
  dataIndex: keyof Item;
  record: Record<keyof Item, TAny>;
  requireMessage: string;
  required?: boolean;
  loading?: boolean;
  handleSave: (record: TAny) => Promise<void>;
  className?: string;
  style?: CSSProperties;
  validationRules?: Rule[];
  // Internal flags coming from antd's Table that should not reach the DOM
  editing?: boolean;
}

export const EditableCell = ({
  title,
  editable,
  children,
  dataIndex,
  record,
  requireMessage,
  required = false,
  loading = false,
  handleSave,
  className,
  style,
  validationRules,
  editing: _editingFlag,
  ...restProps
}: EditableCellProps) => {
  const [editing, setEditing] = useState(false);
  const inputRef = useRef<InputRef>(null);
  const form = useContext(EditableContext)!;

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
    }
  }, [editing, dataIndex, record]);

  useEffect(() => {
    if (loading) {
      form.resetFields();
      setEditing(false);
    }
  }, [form, loading]);

  useEffect(() => {
    document.addEventListener('keyup', (e) => {
      if (e.key === 'Escape') {
        setEditing(false);
      }
    });
  }, []);

  const toggleEdit = () => {
    const value = record[dataIndex]?.value || record[dataIndex];
    setEditing(!editing);
    form.setFieldsValue({
      [dataIndex]: value
    });
  };


  const save = async () => {
    try {
      const values = await form.validateFields();
      const lastAdjustedCell = Object.keys(values).slice(-1)[0];

      if (values[lastAdjustedCell] === null || values[lastAdjustedCell] === undefined || values[lastAdjustedCell] === "" || values[lastAdjustedCell] === 0) {
        message.info(`The Adjustment on ${lastAdjustedCell} is ignored`);
        setEditing(false);
        return;
      }

      const adjustments = {
        [lastAdjustedCell]: {
          value: values[lastAdjustedCell],
          message: 'N/A'
        },
      };
      toggleEdit();
      await handleSave({ key: record.key, ...adjustments });
      return { ...record, ...values };
    } catch (errInfo) {
      console.error('Save failed:', errInfo);
      return {};
    }
  };

  let childNode = children;

  if (editable) {
    // Combine default rules with validationRules
    const defaultRules: Rule[] = [
      {
        required,
        message: `${requireMessage || title} is required.`,
      },
    ];
    const rules = validationRules ? [...defaultRules, ...validationRules] : defaultRules;

    childNode = editing ? (
      <Form.Item
        style={{ margin: 0, width: '100%' }}
        name={dataIndex}
        rules={rules}
      >
        <Input
          ref={inputRef}
          autoComplete="off"
          onBlur={save}
          onPressEnter={save}
          min={1}
          type="number"
          style={{ 
            width: '100%',
            maxWidth: '100%',
            textAlign: 'right',
            boxSizing: 'border-box',
          }}
        />
      </Form.Item>
    ) : (
      <div
        className="editable-cell-value-wrap"
        style={{
          padding: 0,
          overflow: 'hidden',
          whiteSpace: 'nowrap',
          width: '100%',
          boxSizing: 'border-box',
        }}
        onClick={(e) => {
          // Let parent <td> handle modifier / range selection (e.g. demand bulk select).
          if (e.metaKey || e.ctrlKey || e.shiftKey) return;
          toggleEdit();
        }}
        onKeyDown={() => null}
        role="button"
        tabIndex={0}
      >
        {children}
      </div>

    );
  }

  // Only forward safe props to the underlying DOM element to avoid
  // React warnings about unknown attributes on <td>.
  const {
    colSpan,
    rowSpan,
    onClick,
    onMouseEnter,
    onMouseLeave,
    onMouseOver,
    onMouseOut,
    onMouseDown,
    onMouseUp,
    ..._unsafeRest
  } = restProps as TAny;

  return (
    <td
      className={className}
      style={style}
      colSpan={colSpan}
      rowSpan={rowSpan}
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onMouseOver={onMouseOver}
      onMouseOut={onMouseOut}
      onMouseDown={onMouseDown}
      onMouseUp={onMouseUp}
    >
      {childNode}
    </td>
  );
};

export default EditableCell;
