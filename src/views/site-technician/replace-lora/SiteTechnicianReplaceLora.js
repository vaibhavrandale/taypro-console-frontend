import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CButton,
  CCard,
  CCardBody,
  CCardHeader,
  CFormSelect,
  CModal,
  CModalBody,
  CModalFooter,
  CModalHeader,
  CModalTitle,
  CSpinner,
  CTable,
  CTableBody,
  CTableDataCell,
  CTableHead,
  CTableHeaderCell,
  CTableRow,
} from "@coreui/react";
import axios from "axios";
import toast from "react-hot-toast";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const SiteTechnicianReplaceLora = () => {
  const [rows, setRows] = useState([]);
  const [available, setAvailable] = useState([]);
  const [loading, setLoading] = useState(true);
  const [robot, setRobot] = useState(null);
  const [newLora, setNewLora] = useState("");
  const [running, setRunning] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get("/api/v1/robots/lora-replace-queue", {
        withCredentials: true,
      });
      setRows(data.data || []);
      setAvailable(data.available || []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not load replacements");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const choices = available.filter(
    (lora) => String(lora.site_id) === String(robot?.site_id),
  );

  const replace = async () => {
    if (!newLora) {
      toast.error("Select the new LoRa number");
      return;
    }
    if (String(newLora) === String(robot.lora_no)) {
      toast.error("New LoRa number must be different from the current one");
      return;
    }
    setRunning(true);
    try {
      await axios.put(
        "/api/v1/robots/deactivate-and-delete-from-lns",
        {
          _id: robot.robot_id,
          robot_no: robot.robot_no,
          deveui: robot.deveui,
          current_lora_no: robot.lora_no,
          new_lora_no: newLora,
        },
        { withCredentials: true },
      );
      await sleep(400);
      await axios.put(
        "/api/v1/robots/activate-and-add-in-lns",
        { robot_no: robot.robot_no },
        { withCredentials: true },
      );
      toast.success(`LoRa ${newLora} is now on ${robot.robot_no}. Ticket closed.`);
      setRobot(null);
      setNewLora("");
      await load();
    } catch (error) {
      toast.error(error.response?.data?.message || "LoRa replace failed");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div>
      <CCard className="mb-4">
        <CCardHeader>Available LoRa PCBs at your sites</CCardHeader>
        <CCardBody>
          {loading ? (
            <CSpinner size="sm" />
          ) : available.length ? (
            <div className="d-flex flex-wrap gap-2">
              {available.map((lora) => (
                <span key={`${lora.site_id}-${lora.serial}`} className="badge bg-dark">
                  {lora.serial} · {lora.site_id}
                </span>
              ))}
            </div>
          ) : (
            <div>No available LoRa PCB has been sent to your sites.</div>
          )}
        </CCardBody>
      </CCard>

      <CCard className="mb-4">
        <CCardHeader className="d-flex justify-content-between align-items-center">
          <span>Replace LoRa</span>
          <Link to="/site-technician/service-tickets/create-new-ticket">
            Create LoRa PCB ticket
          </Link>
        </CCardHeader>
        <CCardBody>
          <p className="text-medium-emphasis">
            Only robots with an open LoRa PCB ticket are listed. Choose a LoRa PCB fault when you create the ticket.
          </p>
          {loading ? (
            <CSpinner size="sm" />
          ) : (
            <CTable hover responsive>
              <CTableHead>
                <CTableRow>
                  <CTableHeaderCell>Ticket</CTableHeaderCell>
                  <CTableHeaderCell>Robot</CTableHeaderCell>
                  <CTableHeaderCell>Site</CTableHeaderCell>
                  <CTableHeaderCell>Current LoRa</CTableHeaderCell>
                  <CTableHeaderCell />
                </CTableRow>
              </CTableHead>
              <CTableBody>
                {rows.map((row) => (
                  <CTableRow key={row.ticket_ref}>
                    <CTableDataCell>{row.ticket_id}</CTableDataCell>
                    <CTableDataCell>{row.robot_no}</CTableDataCell>
                    <CTableDataCell>{row.site_id}</CTableDataCell>
                    <CTableDataCell>{row.lora_no || "—"}</CTableDataCell>
                    <CTableDataCell>
                      <CButton
                        color="primary"
                        size="sm"
                        disabled={!row.robot_id}
                        onClick={() => {
                          setRobot(row);
                          setNewLora("");
                        }}
                      >
                        Replace LoRa
                      </CButton>
                    </CTableDataCell>
                  </CTableRow>
                ))}
                {!rows.length && (
                  <CTableRow>
                    <CTableDataCell colSpan={5}>
                      No open LoRa PCB replacement tickets.
                    </CTableDataCell>
                  </CTableRow>
                )}
              </CTableBody>
            </CTable>
          )}
        </CCardBody>
      </CCard>

      <CModal visible={!!robot} onClose={() => !running && setRobot(null)}>
        <CModalHeader>
          <CModalTitle>Replace LoRa · {robot?.robot_no}</CModalTitle>
        </CModalHeader>
        <CModalBody>
          <div className="mb-2">Current LoRa: {robot?.lora_no || "—"}</div>
          <CFormSelect value={newLora} onChange={(e) => setNewLora(e.target.value)}>
            <option value="">Select available LoRa at {robot?.site_id}</option>
            {choices.map((lora) => (
              <option key={lora.serial} value={lora.serial}>
                {lora.serial}
              </option>
            ))}
          </CFormSelect>
          {!choices.length && (
            <div className="mt-2 text-medium-emphasis">
              No available LoRa PCB is at this site.
            </div>
          )}
        </CModalBody>
        <CModalFooter>
          <CButton color="secondary" disabled={running} onClick={() => setRobot(null)}>
            Cancel
          </CButton>
          <CButton color="primary" disabled={running || !newLora} onClick={replace}>
            {running ? "Replacing..." : "Submit"}
          </CButton>
        </CModalFooter>
      </CModal>
    </div>
  );
};

export default SiteTechnicianReplaceLora;
