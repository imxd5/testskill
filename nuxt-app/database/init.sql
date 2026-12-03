SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(80) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(254) NOT NULL UNIQUE,
  role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'teacher', 'committee')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  must_change_password BOOLEAN NOT NULL DEFAULT TRUE,
  phone VARCHAR(30) NULL,
  job_title VARCHAR(120) NULL,
  department VARCHAR(100) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX users_role_idx (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS assessments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(120) NOT NULL CHECK (CHAR_LENGTH(TRIM(title)) BETWEEN 3 AND 120),
  department VARCHAR(100) NOT NULL CHECK (CHAR_LENGTH(TRIM(department)) BETWEEN 2 AND 100),
  owner_email VARCHAR(254) NOT NULL,
  teacher_id INT UNSIGNED NOT NULL,
  committee_id INT UNSIGNED NOT NULL,
  period_start DATE NULL,
  period_end DATE NULL,
  status VARCHAR(30) NOT NULL,
  score DECIMAL(5, 2) CHECK (score IS NULL OR score BETWEEN 0 AND 100),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX assessments_status_idx (status),
  INDEX assessments_updated_at_idx (updated_at DESC),
  INDEX assessments_teacher_idx (teacher_id),
  INDEX assessments_committee_idx (committee_id),
  CONSTRAINT assessments_status_chk CHECK (status IN ('รอดำเนินการ', 'กำลังประเมิน', 'เสร็จสิ้น')),
  CONSTRAINT assessments_teacher_fk FOREIGN KEY (teacher_id) REFERENCES users(id),
  CONSTRAINT assessments_committee_fk FOREIGN KEY (committee_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS uploaded_files (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  assessment_id INT UNSIGNED NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  stored_name VARCHAR(100) NOT NULL UNIQUE,
  mime_type VARCHAR(120) NOT NULL,
  size_bytes BIGINT UNSIGNED NOT NULL CHECK (size_bytes > 0),
  indicator_id INT UNSIGNED NULL,
  uploaded_by_user_id INT UNSIGNED NULL,
  category VARCHAR(20) NOT NULL DEFAULT 'evidence' CHECK (category IN ('evidence', 'signature')),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX uploaded_files_assessment_idx (assessment_id),
  INDEX uploaded_files_indicator_idx (indicator_id),
  CONSTRAINT uploaded_files_assessment_fk FOREIGN KEY (assessment_id) REFERENCES assessments(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS evaluation_topics (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  assessment_id INT UNSIGNED NOT NULL,
  name VARCHAR(160) NOT NULL,
  description TEXT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX evaluation_topics_assessment_idx (assessment_id, sort_order, id),
  CONSTRAINT evaluation_topics_assessment_fk FOREIGN KEY (assessment_id) REFERENCES assessments(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS evaluation_indicators (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  topic_id INT UNSIGNED NOT NULL,
  name VARCHAR(180) NOT NULL,
  description TEXT NULL,
  weight DECIMAL(6, 2) NOT NULL CHECK (weight > 0 AND weight <= 100),
  evidence_requirement TEXT NULL,
  evaluation_type VARCHAR(20) NOT NULL CHECK (evaluation_type IN ('yes_no', 'scale_1_4')),
  sort_order INT NOT NULL DEFAULT 0,
  INDEX evaluation_indicators_topic_idx (topic_id, sort_order, id),
  CONSTRAINT evaluation_indicators_topic_fk FOREIGN KEY (topic_id) REFERENCES evaluation_topics(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS committee_assignments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  assessment_id INT UNSIGNED NOT NULL,
  committee_id INT UNSIGNED NOT NULL,
  committee_role VARCHAR(20) NOT NULL CHECK (committee_role IN ('chair', 'member')),
  status VARCHAR(20) NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'draft', 'submitted')),
  overall_comment TEXT NULL,
  signature_filename VARCHAR(100) NULL,
  signed_at DATETIME(3) NULL,
  submitted_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY committee_assignments_unique (assessment_id, committee_id),
  INDEX committee_assignments_user_idx (committee_id, status),
  CONSTRAINT committee_assignments_assessment_fk FOREIGN KEY (assessment_id) REFERENCES assessments(id) ON DELETE CASCADE,
  CONSTRAINT committee_assignments_user_fk FOREIGN KEY (committee_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS self_evaluations (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  assessment_id INT UNSIGNED NOT NULL,
  indicator_id INT UNSIGNED NOT NULL,
  teacher_id INT UNSIGNED NOT NULL,
  score_value VARCHAR(5) NOT NULL,
  comment TEXT NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY self_evaluations_unique (indicator_id, teacher_id),
  CONSTRAINT self_evaluations_assessment_fk FOREIGN KEY (assessment_id) REFERENCES assessments(id) ON DELETE CASCADE,
  CONSTRAINT self_evaluations_indicator_fk FOREIGN KEY (indicator_id) REFERENCES evaluation_indicators(id) ON DELETE CASCADE,
  CONSTRAINT self_evaluations_teacher_fk FOREIGN KEY (teacher_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS self_evaluation_details (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  self_evaluation_id INT UNSIGNED NOT NULL,
  detail TEXT NOT NULL,
  evidence_url VARCHAR(2048) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX self_evaluation_details_idx (self_evaluation_id, id),
  CONSTRAINT self_evaluation_details_evaluation_fk FOREIGN KEY (self_evaluation_id) REFERENCES self_evaluations(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS committee_indicator_scores (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  committee_assignment_id INT UNSIGNED NOT NULL,
  indicator_id INT UNSIGNED NOT NULL,
  score_value VARCHAR(5) NOT NULL,
  comment TEXT NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY committee_indicator_scores_unique (committee_assignment_id, indicator_id),
  CONSTRAINT committee_indicator_scores_assignment_fk FOREIGN KEY (committee_assignment_id) REFERENCES committee_assignments(id) ON DELETE CASCADE,
  CONSTRAINT committee_indicator_scores_indicator_fk FOREIGN KEY (indicator_id) REFERENCES evaluation_indicators(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
