const oracledb = require("oracledb");
const { executeQuery } = require("../../db/queryExecutor");
const { executeProcedure } = require("../../db/procedureExecutor");

function resolveSourceTable(userType) {
  const normalized = String(userType || "").toLowerCase();
  if (normalized === "1" || normalized === "inactive") {
    return "atbss_cm.aoup_history_unassigned_accounts";
  }
  return "atbss_cm.aoup_history_allunassigned_accounts";
}

async function searchUnallocatedAccounts(filters) {
  // const tableName = resolveSourceTable(filters.userType);

  // let sql = `
  //   select *
  //     from ${tableName} a
  //    where trunc(a.unallocate_date) between to_date(:startDate, 'DD-Mon-YYYY') and to_date(:endDate, 'DD-Mon-YYYY')
  // `;

  // const binds = {
  //   startDate: filters.startDate,
  //   endDate: filters.endDate,
  // };

  // const normalizedUserId = String(filters.userId || '').trim();
  // if (normalizedUserId && normalizedUserId !== 'E') {
  //   sql += ' and a.var_bankdata_userid = :userId';
  //   binds.userId = normalizedUserId;
  // }

  // sql += ' order by a.unallocate_date desc';

  // const result = await executeQuery(sql, binds);
  // return result.rows || [];

  let id = "";
  if (filters.loggedInUserId.startsWith("E")) {
    id = filters.loggedInUserId.substring(1);
  } else {
    id = filters.loggedInUserId;
  }
  
  let query = "";
  let bind = {};
  if (filters.userType === "All") {
    if (!filters.userId) {
      query += `WITH COMPANY_FOS AS
          (
              SELECT DISTINCT
                  M.NUM_FOS_ID AS FOS_USERID
          
              FROM etech_cm.AOUP_COMPANY_AGENCY_MAP CAM
          
              INNER JOIN etech_cm.AOUP_AGENCY_FOS_MAP M
                  ON M.NUM_AGENCY_ID = CAM.NUM_TO_ENTITYID
                AND M.VAR_STATUS = 'ACTIVE'
          
              WHERE CAM.NUM_FROM_ENTITYID = :loggedInUserId
                AND CAM.VAR_STATUS = 'ACTIVE'
          )
          
          SELECT H.*
          FROM ATBSS_CM.aoup_history_allunassigned_accounts H
          
          INNER JOIN COMPANY_FOS CF
              ON CF.FOS_USERID = 'E' || H.VAR_BANKDATA_USERID
          
          WHERE H.UNALLOCATE_DATE >= TO_DATE(:START_DATE, 'DD-MM-YYYY')
          AND H.UNALLOCATE_DATE < TO_DATE(:END_DATE, 'DD-MM-YYYY') + 1`;

      bind = {
        loggedInUserId: id,
        START_DATE: filters.startDate,
        END_DATE: filters.endDate,
      };
    } else {
      query += `WITH COMPANY_FOS AS
          (
              SELECT DISTINCT
                  M.NUM_FOS_ID AS FOS_USERID
          
              FROM etech_cm.AOUP_COMPANY_AGENCY_MAP CAM
          
              INNER JOIN etech_cm.AOUP_AGENCY_FOS_MAP M
                  ON M.NUM_AGENCY_ID = CAM.NUM_TO_ENTITYID
                AND M.VAR_STATUS = 'ACTIVE'
          
              WHERE CAM.NUM_FROM_ENTITYID = :loggedInUserId
                AND CAM.VAR_STATUS = 'ACTIVE'
          )
          
          SELECT H.*
          FROM ATBSS_CM.aoup_history_allunassigned_accounts H
          
          INNER JOIN COMPANY_FOS CF
              ON CF.FOS_USERID = 'E' || H.VAR_BANKDATA_USERID
          
          WHERE H.UNALLOCATE_DATE >= TO_DATE(:START_DATE, 'DD-MM-YYYY')
          AND H.UNALLOCATE_DATE < TO_DATE(:END_DATE, 'DD-MM-YYYY') + 1
          AND H.VAR_BANKDATA_USERID=:userId`;

      bind = {
        loggedInUserId: id,
        userId: filters.userId,
        START_DATE: filters.startDate,
        END_DATE: filters.endDate,
      };
    }
  } else {
    if (!filters.userId) {
      query += `WITH COMPANY_FOS AS
        (
            SELECT DISTINCT
                M.NUM_FOS_ID AS FOS_USERID
        
            FROM etech_cm.AOUP_COMPANY_AGENCY_MAP CAM
        
            INNER JOIN etech_cm.AOUP_AGENCY_FOS_MAP M
                ON M.NUM_AGENCY_ID = CAM.NUM_TO_ENTITYID
              AND M.VAR_STATUS = 'ACTIVE'
        
            WHERE CAM.NUM_FROM_ENTITYID = :loggedInUserId
              AND CAM.VAR_STATUS = 'ACTIVE'
        )
        
        SELECT H.*
        FROM ATBSS_CM.aoup_history_unassigned_accounts H
        
        INNER JOIN COMPANY_FOS CF
            ON CF.FOS_USERID = 'E' || H.VAR_BANKDATA_USERID
        
        WHERE H.UNALLOCATE_DATE >= TO_DATE(:START_DATE, 'DD-MM-YYYY')
        AND H.UNALLOCATE_DATE < TO_DATE(:END_DATE, 'DD-MM-YYYY') + 1`;

      bind = {
        loggedInUserId: id,
        START_DATE: filters.startDate,
        END_DATE: filters.endDate,
      };
    } else {
      query += `WITH COMPANY_FOS AS
        (
            SELECT DISTINCT
                M.NUM_FOS_ID AS FOS_USERID
        
            FROM etech_cm.AOUP_COMPANY_AGENCY_MAP CAM
        
            INNER JOIN etech_cm.AOUP_AGENCY_FOS_MAP M
                ON M.NUM_AGENCY_ID = CAM.NUM_TO_ENTITYID
              AND M.VAR_STATUS = 'ACTIVE'
        
            WHERE CAM.NUM_FROM_ENTITYID = :loggedInUserId
              AND CAM.VAR_STATUS = 'ACTIVE'
        )
        
        SELECT H.*
        FROM ATBSS_CM.aoup_history_unassigned_accounts H
        
        INNER JOIN COMPANY_FOS CF
            ON CF.FOS_USERID = 'E' || H.VAR_BANKDATA_USERID
        
        WHERE H.UNALLOCATE_DATE >= TO_DATE(:START_DATE, 'DD-MM-YYYY')
        AND H.UNALLOCATE_DATE < TO_DATE(:END_DATE, 'DD-MM-YYYY') + 1
        AND H.VAR_BANKDATA_USERID=:userId`;

      bind = {
        loggedInUserId: id,
        userId: filters.userId,
        START_DATE: filters.startDate,
        END_DATE: filters.endDate,
      };
    }
  }

  const result = await executeQuery(query, bind);
  return result.rows || [];
}

async function unallocateAllUsersAccounts() {
  const statement = `
    BEGIN
      atbss_cm.AOUP_ALLUNASSIGN_ACCOUNTS(
        :out_ErrorCode,
        :out_ErrorMsg
      );
    END;
  `;

  const binds = {
    out_ErrorCode: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
    out_ErrorMsg: {
      dir: oracledb.BIND_OUT,
      type: oracledb.STRING,
      maxSize: 1000,
    },
  };

  const result = await executeProcedure({ statement, binds, useTx: false });
  return result.outBinds;
}

module.exports = {
  searchUnallocatedAccounts,
  unallocateAllUsersAccounts,
};
